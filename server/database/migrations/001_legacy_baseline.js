const requiredColumns = {
  menu_items: ["id", "price", "original_price"],

  operational_settings: ["id", "flat_fee_per_guest"],

  app_users: ["id"],

  app_sessions: ["id", "user_id"],

  pos_order_items: [
    "id",
    "order_id",
    "unit_price_snapshot",
    "quantity",
    "line_subtotal_amount",
  ],

  pos_orders: [
    "id",

    "status",

    "billing_status",

    "discount_type",

    "discount_value",

    "discount_amount",

    "flat_fee",

    "subtotal_amount",

    "vat_amount",

    "serving_amount",

    "flat_total_amount",

    "total_amount",
  ],
}

function getTableNames(db) {
  return new Set(
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map(({ name }) => name),
  )
}

export default {
  version: 1,

  name: "legacy-schema-baseline",

  up(db) {
    const tableNames = getTableNames(db)

    const missing = []

    for (const [tableName, columns] of Object.entries(requiredColumns)) {
      if (!tableNames.has(tableName)) {
        missing.push(`${tableName} (table)`)

        continue
      }

      const existingColumns = new Set(
        db
          .prepare(`PRAGMA table_info(${tableName})`)
          .all()
          .map(({ name }) => name),
      )

      for (const column of columns) {
        if (!existingColumns.has(column)) {
          missing.push(`${tableName}.${column}`)
        }
      }
    }

    if (missing.length > 0) {
      throw new Error(
        `Legacy schema baseline failed; missing: ${missing.join(", ")}`,
      )
    }

    return { checkedTables: Object.keys(requiredColumns).length }
  },
}
