-- Sistema Restaurante POS - initial cloud schema for MariaDB 10.5+
-- Select the empty Hostinger database before importing this file.
-- This file creates tables only; it does not create a database, users, tenants, or secrets.
-- Import once into a new database. IF NOT EXISTS is not a schema-upgrade mechanism.
-- All DATETIME values are UTC. The API must enforce tenant/device authorization
-- and validate payload privacy before writing any synchronized business data.
-- For each device installation, the API must set active_slot_id to slot_id
-- while status is active, and NULL for all other statuses.

SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tenants (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  display_name VARCHAR(160) NOT NULL,
  status ENUM('active', 'suspended', 'closed') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id),
  KEY idx_tenants_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS branches (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  name VARCHAR(160) NOT NULL,
  status ENUM('active', 'suspended', 'closed') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, branch_id),
  KEY idx_branches_tenant_status (tenant_id, status),
  CONSTRAINT fk_branches_tenant
    FOREIGN KEY (tenant_id) REFERENCES tenants (tenant_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contracts (
  contract_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  device_limit SMALLINT UNSIGNED NOT NULL,
  status ENUM('active', 'suspended', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (contract_id),
  UNIQUE KEY uq_contracts_tenant_contract (tenant_id, contract_id),
  KEY idx_contracts_tenant_status (tenant_id, status),
  CONSTRAINT chk_contract_device_limit CHECK (device_limit > 0),
  CONSTRAINT chk_contract_dates CHECK (ends_at IS NULL OR ends_at >= starts_at),
  CONSTRAINT fk_contracts_tenant
    FOREIGN KEY (tenant_id) REFERENCES tenants (tenant_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS device_slots (
  slot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  contract_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  slot_number SMALLINT UNSIGNED NOT NULL,
  status ENUM('active', 'suspended', 'revoked', 'expired') NOT NULL DEFAULT 'active',
  secret_verifier_hash VARBINARY(255) NULL,
  authority_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (slot_id),
  UNIQUE KEY uq_device_slots_tenant_slot (tenant_id, slot_id),
  UNIQUE KEY uq_device_slots_number (tenant_id, slot_number),
  KEY idx_device_slots_contract (tenant_id, contract_id),
  CONSTRAINT chk_device_slot_number CHECK (slot_number > 0),
  CONSTRAINT fk_device_slots_contract
    FOREIGN KEY (tenant_id, contract_id) REFERENCES contracts (tenant_id, contract_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS nodes (
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM('active', 'offline', 'revoked', 'blocked') NOT NULL DEFAULT 'active',
  schema_version INT UNSIGNED NOT NULL DEFAULT 1,
  last_seen_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (node_id),
  UNIQUE KEY uq_nodes_tenant_node (tenant_id, node_id),
  KEY idx_nodes_branch_status (tenant_id, branch_id, status),
  CONSTRAINT fk_nodes_branch
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, branch_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS device_installations (
  device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  slot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM('pending', 'active', 'revoked', 'blocked') NOT NULL DEFAULT 'pending',
  credential_hash BINARY(32) NULL,
  active_slot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  registered_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  authorized_at DATETIME(3) NULL,
  revoked_at DATETIME(3) NULL,
  last_seen_at DATETIME(3) NULL,
  PRIMARY KEY (device_id),
  UNIQUE KEY uq_device_installations_tenant_device (tenant_id, device_id),
  UNIQUE KEY uq_device_installations_active_slot (tenant_id, active_slot_id),
  UNIQUE KEY uq_device_installations_credential_hash (credential_hash),
  KEY idx_device_installations_slot_status (tenant_id, slot_id, status),
  CONSTRAINT chk_device_installations_active_slot CHECK (
    (status = 'active' AND active_slot_id IS NOT NULL AND active_slot_id = slot_id)
    OR (status <> 'active' AND active_slot_id IS NULL)
  ),
  CONSTRAINT fk_device_installations_slot
    FOREIGN KEY (tenant_id, slot_id) REFERENCES device_slots (tenant_id, slot_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_device_installations_branch
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, branch_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tenant_admin_accounts (
  account_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARBINARY(255) NULL,
  email_verified_at DATETIME(3) NULL,
  status ENUM('invited', 'active', 'suspended', 'closed') NOT NULL DEFAULT 'invited',
  invitation_hash BINARY(32) NULL,
  invitation_expires_at DATETIME(3) NULL,
  recovery_code_hash BINARY(32) NULL,
  recovery_code_used_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (account_id),
  UNIQUE KEY uq_tenant_admin_accounts (tenant_id, account_id),
  UNIQUE KEY uq_tenant_admin_email (tenant_id, email),
  UNIQUE KEY uq_tenant_admin_invitation_hash (invitation_hash),
  KEY idx_tenant_admin_status (tenant_id, status),
  CONSTRAINT fk_tenant_admin_accounts_tenant
    FOREIGN KEY (tenant_id) REFERENCES tenants (tenant_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS device_transfer_requests (
  request_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  slot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  old_device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  new_device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  requested_by_account_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  approved_by_account_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  idempotency_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM(
    'requested',
    'awaiting_admin_approval',
    'accepted_local',
    'sync_pending',
    'cloud_acked',
    'rejected',
    'conflict'
  ) NOT NULL DEFAULT 'requested',
  requested_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3) NULL,
  PRIMARY KEY (request_id),
  UNIQUE KEY uq_device_transfer_idempotency (tenant_id, idempotency_key),
  KEY idx_device_transfer_status (tenant_id, status, requested_at),
  CONSTRAINT fk_device_transfer_slot
    FOREIGN KEY (tenant_id, slot_id) REFERENCES device_slots (tenant_id, slot_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_device_transfer_old_device
    FOREIGN KEY (tenant_id, old_device_id) REFERENCES device_installations (tenant_id, device_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_device_transfer_new_device
    FOREIGN KEY (tenant_id, new_device_id) REFERENCES device_installations (tenant_id, device_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_device_transfer_requester
    FOREIGN KEY (tenant_id, requested_by_account_id) REFERENCES tenant_admin_accounts (tenant_id, account_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_device_transfer_approver
    FOREIGN KEY (tenant_id, approved_by_account_id) REFERENCES tenant_admin_accounts (tenant_id, account_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_inbox (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  operation_type VARCHAR(64) NOT NULL,
  payload_hash BINARY(32) NOT NULL,
  result_json LONGTEXT NOT NULL,
  received_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, operation_id),
  KEY idx_sync_inbox_node_received (tenant_id, node_id, received_at),
  CONSTRAINT chk_sync_inbox_result_json CHECK (JSON_VALID(result_json)),
  CONSTRAINT fk_sync_inbox_node
    FOREIGN KEY (tenant_id, node_id) REFERENCES nodes (tenant_id, node_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_cursors (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  stream VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cursor_value VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, node_id, stream),
  CONSTRAINT fk_sync_cursors_node
    FOREIGN KEY (tenant_id, node_id) REFERENCES nodes (tenant_id, node_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_conflicts (
  conflict_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  local_version VARCHAR(128) NULL,
  remote_version VARCHAR(128) NULL,
  status ENUM('open', 'resolved', 'rejected') NOT NULL DEFAULT 'open',
  resolution_code VARCHAR(64) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3) NULL,
  PRIMARY KEY (conflict_id),
  KEY idx_sync_conflicts_status_created (tenant_id, status, created_at),
  CONSTRAINT fk_sync_conflicts_operation
    FOREIGN KEY (tenant_id, operation_id) REFERENCES sync_inbox (tenant_id, operation_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_orders (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_number INT UNSIGNED NOT NULL,
  table_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  operational_status VARCHAR(32) NOT NULL,
  billing_status VARCHAR(32) NOT NULL,
  opened_at DATETIME(3) NOT NULL,
  served_at DATETIME(3) NULL,
  closed_at DATETIME(3) NULL,
  subtotal_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  discount_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  flat_fee_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  vat_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  serving_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  total_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  actor_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  version BIGINT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, branch_id, node_id, local_id),
  KEY idx_cloud_orders_branch_opened (tenant_id, branch_id, opened_at),
  KEY idx_cloud_orders_node_local (tenant_id, node_id, local_id),
  KEY idx_cloud_orders_status (tenant_id, branch_id, operational_status, billing_status),
  CONSTRAINT fk_cloud_orders_branch
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, branch_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_orders_node
    FOREIGN KEY (tenant_id, node_id) REFERENCES nodes (tenant_id, node_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_order_items (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  item_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  menu_item_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  product_name_snapshot VARCHAR(200) NOT NULL,
  category_name_snapshot VARCHAR(120) NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price_cop BIGINT UNSIGNED NOT NULL,
  discount_amount_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  line_subtotal_amount_cop BIGINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, branch_id, node_id, order_local_id, item_local_id),
  KEY idx_cloud_order_items_product (tenant_id, menu_item_local_id),
  CONSTRAINT chk_cloud_order_item_quantity CHECK (quantity > 0),
  CONSTRAINT fk_cloud_order_items_order
    FOREIGN KEY (tenant_id, branch_id, node_id, order_local_id)
    REFERENCES cloud_orders (tenant_id, branch_id, node_id, local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_payments (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payment_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  amount_applied_cop BIGINT UNSIGNED NOT NULL,
  amount_received_cop BIGINT UNSIGNED NULL,
  change_cop BIGINT UNSIGNED NOT NULL DEFAULT 0,
  confirmation_source VARCHAR(32) NOT NULL,
  idempotency_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  actor_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_at DATETIME(3) NOT NULL,
  PRIMARY KEY (tenant_id, branch_id, node_id, payment_local_id),
  UNIQUE KEY uq_cloud_payments_idempotency (tenant_id, node_id, idempotency_key),
  KEY idx_cloud_payments_order_created (tenant_id, branch_id, node_id, order_local_id, created_at),
  CONSTRAINT chk_cloud_payment_amount CHECK (amount_applied_cop > 0),
  CONSTRAINT chk_cloud_payment_cash CHECK (
    (amount_received_cop IS NULL AND change_cop = 0)
    OR (
      amount_received_cop IS NOT NULL
      AND amount_received_cop >= change_cop
      AND amount_received_cop - change_cop = amount_applied_cop
    )
  ),
  CONSTRAINT fk_cloud_payments_order
    FOREIGN KEY (tenant_id, branch_id, node_id, order_local_id)
    REFERENCES cloud_orders (tenant_id, branch_id, node_id, local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_payment_reversals (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  reversal_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payment_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  order_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  amount_cop BIGINT UNSIGNED NOT NULL,
  reason_code VARCHAR(64) NOT NULL,
  idempotency_key VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_by_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  authorized_by_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_at DATETIME(3) NOT NULL,
  PRIMARY KEY (tenant_id, branch_id, node_id, reversal_local_id),
  UNIQUE KEY uq_cloud_reversals_idempotency (tenant_id, node_id, idempotency_key),
  KEY idx_cloud_reversals_payment (tenant_id, branch_id, node_id, payment_local_id),
  CONSTRAINT chk_cloud_reversal_amount CHECK (amount_cop > 0),
  CONSTRAINT fk_cloud_reversals_payment
    FOREIGN KEY (tenant_id, branch_id, node_id, payment_local_id)
    REFERENCES cloud_payments (tenant_id, branch_id, node_id, payment_local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_reversals_order
    FOREIGN KEY (tenant_id, branch_id, node_id, order_local_id)
    REFERENCES cloud_orders (tenant_id, branch_id, node_id, local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_cash_sessions (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cash_session_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cash_register_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status VARCHAR(32) NOT NULL,
  opening_amount_cop BIGINT UNSIGNED NOT NULL,
  expected_amount_cop BIGINT UNSIGNED NULL,
  counted_amount_cop BIGINT UNSIGNED NULL,
  difference_amount_cop BIGINT NULL,
  opened_by_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  closed_by_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  opened_at DATETIME(3) NOT NULL,
  closed_at DATETIME(3) NULL,
  PRIMARY KEY (tenant_id, branch_id, node_id, cash_session_local_id),
  KEY idx_cloud_cash_sessions_branch_opened (tenant_id, branch_id, opened_at),
  CONSTRAINT fk_cloud_cash_sessions_branch
    FOREIGN KEY (tenant_id, branch_id) REFERENCES branches (tenant_id, branch_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_cash_sessions_node
    FOREIGN KEY (tenant_id, node_id) REFERENCES nodes (tenant_id, node_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_cash_movements (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  branch_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  movement_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  cash_session_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  payment_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  reversal_local_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  movement_type VARCHAR(32) NOT NULL,
  amount_cop BIGINT UNSIGNED NOT NULL,
  reason_code VARCHAR(64) NULL,
  actor_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  created_at DATETIME(3) NOT NULL,
  PRIMARY KEY (tenant_id, branch_id, node_id, movement_local_id),
  KEY idx_cloud_cash_movements_session (tenant_id, branch_id, node_id, cash_session_local_id, created_at),
  CONSTRAINT chk_cloud_cash_movement_amount CHECK (amount_cop > 0),
  CONSTRAINT fk_cloud_cash_movements_session
    FOREIGN KEY (tenant_id, branch_id, node_id, cash_session_local_id)
    REFERENCES cloud_cash_sessions (tenant_id, branch_id, node_id, cash_session_local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_cash_movements_payment
    FOREIGN KEY (tenant_id, branch_id, node_id, payment_local_id)
    REFERENCES cloud_payments (tenant_id, branch_id, node_id, payment_local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_cash_movements_reversal
    FOREIGN KEY (tenant_id, branch_id, node_id, reversal_local_id)
    REFERENCES cloud_payment_reversals (tenant_id, branch_id, node_id, reversal_local_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cloud_audit_events (
  tenant_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  event_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  node_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  device_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  actor_ref CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(64) NULL,
  entity_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NULL,
  metadata_json LONGTEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (tenant_id, event_id),
  KEY idx_cloud_audit_created (tenant_id, created_at),
  KEY idx_cloud_audit_entity (tenant_id, entity_type, entity_id),
  CONSTRAINT chk_cloud_audit_metadata_json CHECK (
    metadata_json IS NULL OR JSON_VALID(metadata_json)
  ),
  CONSTRAINT fk_cloud_audit_node
    FOREIGN KEY (tenant_id, node_id) REFERENCES nodes (tenant_id, node_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_cloud_audit_device
    FOREIGN KEY (tenant_id, device_id)
    REFERENCES device_installations (tenant_id, device_id)
    ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name)
VALUES (1, 'hostinger_cloud_base')
ON DUPLICATE KEY UPDATE name = VALUES(name);
