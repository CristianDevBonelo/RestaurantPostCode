import baselineMigration from "./migrations/001_legacy_baseline.js"

import financeMigration from "./migrations/002_finance_cop.js"

import syncDeviceMigration from "./migrations/003_sync_device_support.js"

import orderLifecycleMigration from "./migrations/004_order_lifecycle.js"

const migrations = [
  baselineMigration,
  financeMigration,
  syncDeviceMigration,
  orderLifecycleMigration,
]

export function runMigrations(db) {
  db.pragma("foreign_keys = ON")

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `)

  const appliedVersions = new Set(
    db
      .prepare("SELECT version FROM schema_migrations")
      .all()
      .map(({ version }) => version),
  )

  const results = []

  const transaction = db.transaction(() => {
    for (const migration of migrations) {
      if (appliedVersions.has(migration.version)) {
        continue
      }

      const result = migration.up(db)

      db.prepare(`
        INSERT INTO schema_migrations (version, name, applied_at)
        VALUES (?, ?, ?)
      `).run(migration.version, migration.name, new Date().toISOString())

      results.push({ version: migration.version, name: migration.name, result })
    }
  })

  transaction()

  return results
}
