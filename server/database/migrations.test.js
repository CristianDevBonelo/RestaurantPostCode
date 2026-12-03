import assert from "node:assert/strict"

import Database from "better-sqlite3"

import test from "node:test"

import { runMigrations } from "./migrate.js"
import {
  closeCashSession,
  openCashSession,
  recordOrderPayments,
} from "./payment-service.js"

function createLegacyDatabase() {
  const db = new Database(":memory:")

  db.pragma("foreign_keys = ON")

  db.exec(`
    CREATE TABLE categories (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      emoji TEXT NOT NULL,
      sort_order INTEGER NOT NULL
    );
    CREATE TABLE menu_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      category_id TEXT NOT NULL,
      price REAL NOT NULL,
      original_price REAL,
      image TEXT NOT NULL,
      tags_json TEXT NOT NULL DEFAULT '[]',
      popular INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );
    CREATE TABLE operational_settings (
      id INTEGER PRIMARY KEY,
      flat_fee_per_guest REAL NOT NULL
    );
    CREATE TABLE app_users (id TEXT PRIMARY KEY);
    CREATE TABLE app_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES app_users(id)
    );
    CREATE TABLE pos_orders (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      billing_status TEXT NOT NULL,
      discount_type TEXT NOT NULL,
      discount_value REAL NOT NULL,
      discount_amount REAL NOT NULL,
      flat_fee REAL NOT NULL,
      subtotal_amount REAL NOT NULL,
      vat_amount REAL NOT NULL,
      serving_amount REAL NOT NULL,
      flat_total_amount REAL NOT NULL,
      total_amount REAL NOT NULL
    );
    CREATE TABLE pos_order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      unit_price_snapshot REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_subtotal_amount REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES pos_orders(id)
    );
    INSERT INTO categories VALUES ('cat-1', 'Comida', 'x', 1);
    INSERT INTO menu_items (id, name, description, category_id, price, original_price, image, sort_order)
    VALUES ('item-1', 'Producto', '', 'cat-1', 100.50, NULL, '', 1),
      ('item-2', 'Producto 2', '', 'cat-1', 10.49, 12.50, '', 2);
    INSERT INTO operational_settings VALUES (1, 0.50);
    INSERT INTO app_users VALUES ('cashier-1'), ('admin-1');
    INSERT INTO pos_orders VALUES
      ('active-1', 'open', 'in_progress', 'percent', 0, 0, 0, 100.50, 0, 0, 0, 100.50),
      ('active-2', 'served', 'payable', 'fixed', 0.50, 0.50, 0, 10.50, 0, 0, 0, 10.00),
      ('closed-1', 'closed', 'paid', 'percent', 0, 0, 0, 19.25, 0, 0, 0, 19.25);
    INSERT INTO pos_order_items VALUES
      ('line-1', 'active-1', 100.50, 1, 100.50),
      ('line-2', 'active-2', 10.50, 1, 10.50),
      ('line-3', 'closed-1', 19.25, 1, 19.25);
  `)

  return db
}

test("migrates active COP values while preserving closed paid orders", () => {
  const db = createLegacyDatabase()

  try {
    const applied = runMigrations(db)

    assert.deepEqual(
      applied.map(({ version }) => version),
      [1, 2, 3, 4],
    )

    assert.deepEqual(db.pragma("foreign_key_check"), [])

    const kitchenQueue = db
      .prepare("SELECT id, kitchen_sent_at FROM pos_orders ORDER BY id")
      .all()
    assert.equal(
      kitchenQueue.find(({ id }) => id === "active-1").kitchen_sent_at,
      null,
    )
    assert.ok(kitchenQueue.find(({ id }) => id === "active-2").kitchen_sent_at)

    const active = db
      .prepare(`
      SELECT subtotal_amount_cop, discount_value_cop, discount_amount_cop,
        total_amount_cop, money_version
      FROM pos_orders WHERE id = 'active-1'
    `)
      .get()

    assert.deepEqual(active, {
      subtotal_amount_cop: 101,

      discount_value_cop: null,

      discount_amount_cop: 0,

      total_amount_cop: 101,

      money_version: 1,
    })

    const closed = db
      .prepare(`
      SELECT subtotal_amount, subtotal_amount_cop, total_amount, total_amount_cop, money_version
      FROM pos_orders WHERE id = 'closed-1'
    `)
      .get()

    assert.deepEqual(closed, {
      subtotal_amount: 19.25,

      subtotal_amount_cop: null,

      total_amount: 19.25,

      total_amount_cop: null,

      money_version: 0,
    })

    const closedItem = db
      .prepare(`
      SELECT unit_price_snapshot, unit_price_cop, line_subtotal_amount, line_subtotal_amount_cop
      FROM pos_order_items WHERE id = 'line-3'
    `)
      .get()

    assert.deepEqual(closedItem, {
      unit_price_snapshot: 19.25,

      unit_price_cop: null,

      line_subtotal_amount: 19.25,

      line_subtotal_amount_cop: null,
    })

    assert.equal(
      db.prepare("SELECT price_cop FROM menu_items WHERE id = 'item-1'").get()
        .price_cop,

      101,
    )

    assert.equal(
      db
        .prepare("SELECT COUNT(*) AS count FROM legacy_money_conversion_audit")
        .get().count > 0,

      true,
    )

    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM payments").get().count,
      0,
    )

    assert.deepEqual(runMigrations(db), [])
  } finally {
    db.close()
  }
})

test("records partial and mixed payments idempotently and frees the table at zero balance", () => {
  const db = createLegacyDatabase()

  try {
    runMigrations(db)
    db.exec(`
      ALTER TABLE pos_orders ADD COLUMN table_id TEXT;
      ALTER TABLE pos_orders ADD COLUMN account_index INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE pos_orders ADD COLUMN opened_at TEXT;
      ALTER TABLE pos_orders ADD COLUMN paid_at TEXT;
      ALTER TABLE pos_orders ADD COLUMN closed_at TEXT;
      ALTER TABLE pos_orders ADD COLUMN updated_at TEXT;

      CREATE TABLE dining_tables (
        id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        active_order_id TEXT,
        waiter TEXT,
        reserved_for TEXT,
        reserved_at TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE pos_order_status_history (
        id TEXT PRIMARY KEY,
        order_id TEXT NOT NULL,
        from_status TEXT,
        to_status TEXT NOT NULL,
        changed_by TEXT NOT NULL,
        source TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );
      INSERT INTO dining_tables (id, status, active_order_id, updated_at)
      VALUES ('table-1', 'occupied', 'active-2', '2026-01-01T00:00:00.000Z');
      UPDATE pos_orders
      SET status = 'served', billing_status = 'payable', total_amount_cop = 100,
        money_version = 1, table_id = 'table-1', opened_at = '2026-01-01T00:00:00.000Z',
        updated_at = '2026-01-01T00:00:00.000Z'
      WHERE id = 'active-2';
    `)

    const partialTender = {
      method: "cash",
      amountAppliedCop: 30,
      amountReceivedCop: 35,
      idempotencyKey: "partial-cash-001",
    }

    assert.throws(() => recordOrderPayments(db, {
      orderId: "active-2",
      tenders: [partialTender],
      cashierUserId: "cashier-1",
      cashierName: "Caja",
      timestamp: "2026-01-01T08:59:00.000Z",
    }), /Abre la caja principal/)

    const opened = openCashSession(db, {
      openingAmountCop: 10,
      cashierUserId: "cashier-1",
      timestamp: "2026-01-01T09:00:00.000Z",
    })

    const partial = recordOrderPayments(db, {
      orderId: "active-2",
      tenders: [partialTender],
      cashierUserId: "cashier-1",
      cashierName: "Caja",
      timestamp: "2026-01-01T09:01:00.000Z",
    })
    assert.equal(partial.balanceDueCop, 70)
    assert.equal(partial.closed, false)
    assert.equal(
      db.prepare("SELECT change_cop FROM payments WHERE idempotency_key = ?").get(partialTender.idempotencyKey).change_cop,
      5,
    )

    const retry = recordOrderPayments(db, {
      orderId: "active-2",
      tenders: [partialTender],
      cashierUserId: "cashier-1",
      cashierName: "Caja",
      timestamp: "2026-01-01T09:02:00.000Z",
    })
    assert.equal(retry.idempotent, true)
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM payments WHERE order_id = 'active-2'").get().count,
      1,
    )

    assert.throws(() => recordOrderPayments(db, {
      orderId: "active-2",
      tenders: [{
        method: "bank_transfer",
        amountAppliedCop: 71,
        confirmed: true,
        idempotencyKey: "over-balance-001",
      }],
      cashierUserId: "cashier-1",
      cashierName: "Caja",
      timestamp: "2026-01-01T09:03:00.000Z",
    }), /supera el saldo pendiente/)

    const finalPayment = recordOrderPayments(db, {
      orderId: "active-2",
      tenders: [
        {
          method: "cash",
          amountAppliedCop: 20,
          amountReceivedCop: 20,
          idempotencyKey: "final-cash-001",
        },
        {
          method: "bank_transfer",
          amountAppliedCop: 50,
          confirmed: true,
          idempotencyKey: "final-transfer-001",
        },
      ],
      cashierUserId: "cashier-1",
      cashierName: "Caja",
      timestamp: "2026-01-01T09:04:00.000Z",
    })

    assert.equal(finalPayment.balanceDueCop, 0)
    assert.equal(finalPayment.closed, true)
    assert.deepEqual(
      db.prepare("SELECT status, billing_status FROM pos_orders WHERE id = 'active-2'").get(),
      { status: "closed", billing_status: "paid" },
    )
    assert.equal(
      db.prepare("SELECT status FROM dining_tables WHERE id = 'table-1'").get().status,
      "available",
    )

    const closed = closeCashSession(db, {
      sessionId: opened.id,
      countedAmountCop: 58,
      cashierUserId: "cashier-1",
      timestamp: "2026-01-01T09:05:00.000Z",
    })
    assert.equal(closed.expectedAmountCop, 60)
    assert.equal(closed.differenceAmountCop, -2)
    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM cash_movements WHERE cash_session_id = ?").get(opened.id).count,
      2,
    )
  } finally {
    db.close()
  }
})

test("blocks a migration with unreconciled normalized totals and rolls back schema changes", () => {
  const db = createLegacyDatabase()

  try {
    db.prepare(
      "UPDATE pos_orders SET total_amount = 100.49 WHERE id = 'active-1'",
    ).run()

    assert.throws(() => runMigrations(db), /Money reconciliation blocked/)

    const orderColumns = db
      .prepare("PRAGMA table_info(pos_orders)")
      .all()
      .map(({ name }) => name)

    assert.equal(orderColumns.includes("total_amount_cop"), false)

    assert.equal(
      db.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get().count,
      0,
    )
  } finally {
    db.close()
  }
})

test("rejects invalid payment methods and over-reversals at the database layer", () => {
  const db = createLegacyDatabase()

  try {
    runMigrations(db)

    db.prepare(`
      INSERT INTO payments (
        payment_id, order_id, method, amount_applied_cop, amount_received_cop, change_cop,
        confirmation_source, idempotency_key, cashier_user_id, created_at
      ) VALUES ('payment-1', 'active-2', 'card_terminal', 10, 10, 0,
        'cashier_manual', 'op-pay-1', 'cashier-1', '2026-01-01T00:00:00.000Z')
    `).run()

    db.prepare(`
      INSERT INTO payment_reversals (
        reversal_id, payment_id, order_id, amount_cop, reason_code, idempotency_key,
        created_by, authorized_by, created_at
      ) VALUES ('reversal-1', 'payment-1', 'active-2', 4, 'customer_refund',
        'op-reversal-1', 'cashier-1', 'admin-1', '2026-01-01T00:01:00.000Z')
    `).run()

    assert.throws(() => {
      db.prepare(`
        INSERT INTO payment_reversals (
          reversal_id, payment_id, order_id, amount_cop, reason_code, idempotency_key,
          created_by, authorized_by, created_at
        ) VALUES ('reversal-2', 'payment-1', 'active-2', 7, 'customer_refund',
          'op-reversal-2', 'cashier-1', 'admin-1', '2026-01-01T00:02:00.000Z')
      `).run()
    }, /reversal amount exceeds original payment/)

    assert.throws(() => {
      db.prepare(
        "UPDATE payments SET amount_applied_cop = 1 WHERE payment_id = 'payment-1'",
      ).run()
    }, /payments are immutable/)

    assert.throws(() => {
      db.prepare(
        "DELETE FROM payment_reversals WHERE reversal_id = 'reversal-1'",
      ).run()
    }, /payment reversals are immutable/)

    assert.throws(() => {
      db.prepare(`
        INSERT INTO payments (
          payment_id, order_id, method, amount_applied_cop, amount_received_cop, change_cop,
          confirmation_source, idempotency_key, cashier_user_id, created_at
        ) VALUES ('payment-invalid', 'active-2', 'credit', 1, 1, 0,
          'cashier_manual', 'op-invalid', 'cashier-1', '2026-01-01T00:03:00.000Z')
      `).run()
    }, /CHECK constraint failed/)

    assert.throws(() => {
      db.prepare(`
        INSERT INTO payments (
          payment_id, order_id, method, amount_applied_cop, amount_received_cop, change_cop,
          confirmation_source, idempotency_key, cashier_user_id, created_at
        ) VALUES ('payment-over-balance', 'active-2', 'cash', 7, 7, 0,
          'cash_counted', 'op-over-balance', 'cashier-1', '2026-01-01T00:03:00.000Z')
      `).run()
    }, /payment exceeds order balance or order is not payable/)
  } finally {
    db.close()
  }
})
