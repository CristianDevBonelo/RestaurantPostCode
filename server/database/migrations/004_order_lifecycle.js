function hasColumn(db, tableName, columnName) {
  return db
    .prepare(`PRAGMA table_info(${tableName})`)
    .all()
    .some(({ name }) => name === columnName)
}

export default {
  version: 4,

  name: "order-lifecycle-and-partial-payments",

  up(db) {
    const kitchenSentAtAdded = !hasColumn(db, "pos_orders", "kitchen_sent_at")
    const sentAtFallbackColumns = ["updated_at", "opened_at"].filter((column) =>
      hasColumn(db, "pos_orders", column),
    )
    const sentAtFallback = [...sentAtFallbackColumns, "CURRENT_TIMESTAMP"].join(", ")
    const queueIndexColumns = ["status", "kitchen_sent_at", "opened_at"].filter(
      (column) => column === "kitchen_sent_at" || hasColumn(db, "pos_orders", column),
    )

    if (kitchenSentAtAdded) {
      db.exec("ALTER TABLE pos_orders ADD COLUMN kitchen_sent_at TEXT")
    }

    db.exec(`
      UPDATE pos_orders
      SET kitchen_sent_at = COALESCE(kitchen_sent_at, ${sentAtFallback})
      WHERE status IN ('preparing', 'ready', 'picked_up', 'served', 'closed')
    `)

    db.exec(`
      DROP TRIGGER IF EXISTS payment_cannot_exceed_order_balance;

      CREATE TRIGGER payment_cannot_exceed_order_balance
      BEFORE INSERT ON payments
      WHEN COALESCE(
        (SELECT money_version FROM pos_orders WHERE id = NEW.order_id),
        0
      ) != 1
        OR COALESCE(
          (SELECT status FROM pos_orders WHERE id = NEW.order_id),
          ''
        ) != 'served'
        OR COALESCE(
          (SELECT billing_status FROM pos_orders WHERE id = NEW.order_id),
          ''
        ) NOT IN ('payable', 'partially_paid')
        OR NEW.amount_applied_cop + COALESCE((
          SELECT SUM(payments.amount_applied_cop)
            - COALESCE((
              SELECT SUM(payment_reversals.amount_cop)
              FROM payment_reversals
              WHERE payment_reversals.order_id = NEW.order_id
            ), 0)
          FROM payments
          WHERE payments.order_id = NEW.order_id
        ), 0) > COALESCE(
          (SELECT total_amount_cop FROM pos_orders WHERE id = NEW.order_id),
          0
        )
      BEGIN
        SELECT RAISE(ABORT, 'payment exceeds order balance or order is not payable');
      END;

      CREATE TRIGGER order_cannot_close_with_unpaid_balance
      BEFORE UPDATE OF status, billing_status ON pos_orders
      WHEN NEW.status = 'closed'
        AND NEW.billing_status = 'paid'
        AND COALESCE(NEW.money_version, 0) = 1
        AND COALESCE((
          SELECT SUM(amount_applied_cop)
          FROM payments
          WHERE order_id = NEW.id
        ), 0) - COALESCE((
          SELECT SUM(amount_cop)
          FROM payment_reversals
          WHERE order_id = NEW.id
        ), 0) != COALESCE(NEW.total_amount_cop, 0)
      BEGIN
        SELECT RAISE(ABORT, 'order cannot close with unpaid balance');
      END;

      CREATE INDEX IF NOT EXISTS pos_orders_kitchen_queue
        ON pos_orders(${queueIndexColumns.join(", ")});
    `)

    return {
      kitchenSentAtAdded,
      legacyKitchenOrdersMarkedSent: db
        .prepare("SELECT COUNT(*) AS count FROM pos_orders WHERE kitchen_sent_at IS NOT NULL")
        .get().count,
    }
  },
}
