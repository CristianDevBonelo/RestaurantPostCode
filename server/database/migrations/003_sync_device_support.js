function hasColumn(db, tableName, columnName) {
  return db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .some(({ name }) => name === columnName)
}

export default {
  version: 3,

  name: "local-sync-device-support",

  up(db) {
    db.exec(`
      CREATE TABLE node_metadata (
        singleton_id INTEGER PRIMARY KEY CHECK (singleton_id = 1),
        tenant_id TEXT NOT NULL,
        branch_id TEXT NOT NULL,
        node_id TEXT NOT NULL UNIQUE,
        schema_version INTEGER NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE device_installations (
        device_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        branch_id TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'revoked', 'blocked')),
        credential_hash TEXT,
        authorized_at TEXT,
        revoked_at TEXT,
        created_at TEXT NOT NULL
      );

      CREATE UNIQUE INDEX device_installations_one_active_per_slot
        ON device_installations(tenant_id, slot_id)
        WHERE status = 'active';

      CREATE TABLE device_slot_cache (
        slot_id TEXT PRIMARY KEY,
        slot_number INTEGER NOT NULL,
        slot_status TEXT NOT NULL CHECK (slot_status IN ('active', 'suspended', 'revoked', 'expired')),
        current_device_id TEXT,
        authority_version INTEGER NOT NULL,
        synced_at TEXT NOT NULL
      );

      CREATE TABLE device_transfer_requests (
        request_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        old_device_id TEXT,
        new_device_id TEXT NOT NULL,
        requested_by TEXT,
        approved_by TEXT,
        status TEXT NOT NULL CHECK (
          status IN (
            'requested',
            'awaiting_admin_approval',
            'accepted_local',
            'sync_pending',
            'cloud_acked',
            'rejected',
            'conflict'
          )
        ),
        idempotency_key TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL,
        resolved_at TEXT,
        FOREIGN KEY (old_device_id) REFERENCES device_installations(device_id) ON UPDATE CASCADE ON DELETE RESTRICT,
        FOREIGN KEY (new_device_id) REFERENCES device_installations(device_id) ON UPDATE CASCADE ON DELETE RESTRICT,
        FOREIGN KEY (requested_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        FOREIGN KEY (approved_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
      );

      CREATE TABLE sync_inbox (
        operation_id TEXT PRIMARY KEY,
        source TEXT NOT NULL,
        payload_hash TEXT NOT NULL,
        received_at TEXT NOT NULL,
        result TEXT NOT NULL
      );

      CREATE TABLE sync_cursors (
        source TEXT NOT NULL,
        stream TEXT NOT NULL,
        cursor TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (source, stream)
      );

      CREATE TABLE sync_conflicts (
        conflict_id TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL,
        entity_type TEXT NOT NULL,
        entity_id TEXT NOT NULL,
        local_version TEXT,
        remote_version TEXT,
        status TEXT NOT NULL CHECK (status IN ('open', 'resolved', 'rejected')),
        resolution TEXT,
        created_at TEXT NOT NULL,
        resolved_at TEXT
      );

      CREATE TABLE audit_events (
        event_id TEXT PRIMARY KEY,
        actor_user_id TEXT,
        device_id TEXT,
        action TEXT NOT NULL,
        entity_type TEXT,
        entity_id TEXT,
        metadata_redacted TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (actor_user_id) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        FOREIGN KEY (device_id) REFERENCES device_installations(device_id) ON UPDATE CASCADE ON DELETE RESTRICT
      );

      CREATE INDEX device_transfers_status_created
        ON device_transfer_requests(status, created_at);
      CREATE INDEX sync_conflicts_status_created
        ON sync_conflicts(status, created_at);
      CREATE INDEX audit_events_created
        ON audit_events(created_at);

      CREATE TRIGGER audit_events_immutable_update
      BEFORE UPDATE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'audit events are immutable');
      END;

      CREATE TRIGGER audit_events_immutable_delete
      BEFORE DELETE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'audit events are immutable');
      END;
    `)

    const appSessionDeviceColumnAdded = !hasColumn(
      db,
      "app_sessions",
      "device_id",
    )

    if (appSessionDeviceColumnAdded) {
      db.exec(`
        ALTER TABLE app_sessions
        ADD COLUMN device_id TEXT
        REFERENCES device_installations(device_id) ON UPDATE CASCADE ON DELETE RESTRICT
      `)
    }

    return {
      deviceAndSyncTablesCreated: 8,

      appSessionDeviceColumnAdded,
    }
  },
}
