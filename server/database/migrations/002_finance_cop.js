const MIGRATION_VERSION = 2

const MONEY_COLUMNS = {
  menu_items: [
    ["price_cop", "INTEGER"],

    ["original_price_cop", "INTEGER"],
  ],

  operational_settings: [["flat_fee_per_guest_cop", "INTEGER"]],

  pos_order_items: [
    ["unit_price_cop", "INTEGER"],

    ["line_subtotal_amount_cop", "INTEGER"],
  ],

  pos_orders: [
    ["discount_value_cop", "INTEGER"],

    ["discount_amount_cop", "INTEGER"],

    ["flat_fee_cop", "INTEGER"],

    ["subtotal_amount_cop", "INTEGER"],

    ["vat_amount_cop", "INTEGER"],

    ["serving_amount_cop", "INTEGER"],

    ["flat_total_amount_cop", "INTEGER"],

    ["total_amount_cop", "INTEGER"],

    ["money_version", "INTEGER NOT NULL DEFAULT 0"],
  ],
}

const ORDER_MONEY_FIELDS = [
  ["subtotal_amount", "subtotal_amount_cop", "subtotalCop"],

  ["discount_amount", "discount_amount_cop", "discountCop"],

  ["flat_fee", "flat_fee_cop", "flatFeeCop"],

  ["vat_amount", "vat_amount_cop", "vatCop"],

  ["serving_amount", "serving_amount_cop", "servingCop"],

  ["flat_total_amount", "flat_total_amount_cop", "flatTotalCop"],

  ["total_amount", "total_amount_cop", "totalCop"],
]

function decimalParts(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError("Expected a finite SQLite numeric value")
  }

  const text = value.toString()

  const match = text.match(/^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i)

  if (!match) {
    throw new TypeError(`Invalid decimal value: ${text}`)
  }

  return {
    negative: match[1] === "-",

    digits: BigInt(`${match[2]}${match[3] ?? ""}`),

    exponent: Number(match[4] ?? 0) - (match[3]?.length ?? 0),
  }
}

function roundScaledBigInt(value, decimalPlaces = 0) {
  const { negative, digits, exponent } = decimalParts(value)

  const shift = exponent + decimalPlaces

  let rounded

  if (shift >= 0) {
    rounded = digits * 10n ** BigInt(shift)
  } else {
    const divisor = 10n ** BigInt(-shift)

    const quotient = digits / divisor

    const remainder = digits % divisor

    rounded = remainder * 2n >= divisor ? quotient + 1n : quotient
  }

  return negative ? -rounded : rounded
}

function safeNumber(value, context) {
  if (
    value > BigInt(Number.MAX_SAFE_INTEGER) ||
    value < BigInt(Number.MIN_SAFE_INTEGER)
  ) {
    throw new RangeError(`Amount exceeds the safe integer range at ${context}`)
  }

  return Number(value)
}

function toCop(value, context) {
  if (value === null || value === undefined || value < 0) {
    throw new TypeError(`Invalid non-negative COP amount at ${context}`)
  }

  return safeNumber(roundScaledBigInt(value), context)
}

function toCents(value, context) {
  if (value === null || value === undefined || value < 0) {
    throw new TypeError(`Invalid non-negative legacy amount at ${context}`)
  }

  return roundScaledBigInt(value, 2)
}

function amountDelta(normalizedAmount, sourceAmount) {
  const deltaCents =
    BigInt(normalizedAmount) * 100n - toCents(sourceAmount, "audit delta")

  const negative = deltaCents < 0n

  const absolute = negative ? -deltaCents : deltaCents

  const whole = absolute / 100n

  const fraction = String(absolute % 100n).padStart(2, "0")

  return `${negative ? "-" : ""}${whole}.${fraction}`
}

function readColumns(db, tableName) {
  return new Set(
    db
      .prepare(`PRAGMA table_info(${tableName})`)
      .all()
      .map(({ name }) => name),
  )
}

function addMoneyColumns(db) {
  for (const [tableName, columns] of Object.entries(MONEY_COLUMNS)) {
    const existingColumns = readColumns(db, tableName)

    for (const [columnName, columnType] of columns) {
      if (!existingColumns.has(columnName)) {
        db.exec(
          `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnType}`,
        )
      }
    }
  }
}

function issue(issues, code, entityType, detail = null) {
  issues.push({ code, entityType, detail })
}

function buildPlan(db) {
  const issues = []

  const products = []

  const orderItems = []

  const orders = []

  const settings = []

  const ordersRows = db
    .prepare(`
    SELECT id, status, billing_status, discount_type, discount_value, discount_amount,
      flat_fee, subtotal_amount, vat_amount, serving_amount, flat_total_amount, total_amount
    FROM pos_orders
    ORDER BY id
  `)
    .all()

  const orderById = new Map(ordersRows.map((order) => [order.id, order]))

  const itemRows = db
    .prepare(`
    SELECT id, order_id, unit_price_snapshot, quantity, line_subtotal_amount
    FROM pos_order_items
    ORDER BY order_id, id
  `)
    .all()

  const itemsByOrder = new Map()

  for (const item of itemRows) {
    const order = orderById.get(item.order_id)

    if (!order) {
      issue(issues, "orphan_order_item", "pos_order_items")

      continue
    }

    if (order.status === "closed" && order.billing_status === "paid") {
      continue
    }

    if (order.status === "closed" || order.billing_status === "paid") {
      continue
    }

    try {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        issue(issues, "invalid_item_quantity", "pos_order_items")

        continue
      }

      const sourceUnitCents = toCents(
        item.unit_price_snapshot,
        "pos_order_items.unit_price_snapshot",
      )

      const sourceLineCents = toCents(
        item.line_subtotal_amount,
        "pos_order_items.line_subtotal_amount",
      )

      const normalizedUnit = toCop(
        item.unit_price_snapshot,
        "pos_order_items.unit_price_snapshot",
      )

      const normalizedLine = toCop(
        item.line_subtotal_amount,
        "pos_order_items.line_subtotal_amount",
      )

      if (sourceUnitCents * BigInt(item.quantity) !== sourceLineCents) {
        issue(issues, "source_line_total_mismatch", "pos_order_items")
      }

      const normalizedItem = { ...item, normalizedUnit, normalizedLine }

      orderItems.push(normalizedItem)

      const orderItemsForOrder = itemsByOrder.get(item.order_id) ?? []

      orderItemsForOrder.push(normalizedItem)

      itemsByOrder.set(item.order_id, orderItemsForOrder)
    } catch (error) {
      issue(
        issues,
        "invalid_item_amount",
        "pos_order_items",
        error instanceof Error ? error.message : null,
      )
    }
  }

  for (const order of ordersRows) {
    if (order.status === "closed" && order.billing_status === "paid") {
      continue
    }

    if (order.status === "closed" || order.billing_status === "paid") {
      issue(issues, "inconsistent_terminal_order_state", "pos_orders")

      continue
    }

    try {
      const items = itemsByOrder.get(order.id) ?? []

      if (items.length === 0) {
        issue(issues, "nonterminal_order_without_items", "pos_orders")

        continue
      }

      const subtotalCop = safeNumber(
        items.reduce((sum, item) => sum + BigInt(item.normalizedLine), 0n),

        `pos_orders.${order.id}.subtotal_amount`,
      )

      const sourceLineCents = items.reduce(
        (sum, item) =>
          sum +
          toCents(
            item.line_subtotal_amount,
            "pos_order_items.line_subtotal_amount",
          ),

        0n,
      )

      const sourceComponents =
        toCents(order.subtotal_amount, "pos_orders.subtotal_amount") -
        toCents(order.discount_amount, "pos_orders.discount_amount") +
        toCents(order.vat_amount, "pos_orders.vat_amount") +
        toCents(order.serving_amount, "pos_orders.serving_amount") +
        toCents(order.flat_total_amount, "pos_orders.flat_total_amount")

      const sourceTotal = toCents(order.total_amount, "pos_orders.total_amount")

      const subtotalHeaderCop = toCop(
        order.subtotal_amount,
        "pos_orders.subtotal_amount",
      )

      const discountCop = toCop(
        order.discount_amount,
        "pos_orders.discount_amount",
      )

      const vatCop = toCop(order.vat_amount, "pos_orders.vat_amount")

      const servingCop = toCop(
        order.serving_amount,
        "pos_orders.serving_amount",
      )

      const flatTotalCop = toCop(
        order.flat_total_amount,
        "pos_orders.flat_total_amount",
      )

      const totalCop = toCop(order.total_amount, "pos_orders.total_amount")

      if (
        sourceLineCents !==
        toCents(order.subtotal_amount, "pos_orders.subtotal_amount")
      ) {
        issue(issues, "source_order_subtotal_mismatch", "pos_orders")
      }

      if (subtotalHeaderCop !== subtotalCop) {
        issue(issues, "normalized_order_subtotal_mismatch", "pos_orders")
      }

      if (sourceComponents !== sourceTotal) {
        issue(issues, "source_order_total_mismatch", "pos_orders")
      }

      if (
        subtotalCop - discountCop + vatCop + servingCop + flatTotalCop !==
        totalCop
      ) {
        issue(issues, "normalized_order_total_mismatch", "pos_orders")
      }

      const discountValueCop =
        order.discount_type === "fixed"
          ? toCop(order.discount_value, "pos_orders.discount_value")
          : null

      orders.push({
        ...order,

        subtotalCop,

        discountValueCop,

        discountCop,

        flatFeeCop: toCop(order.flat_fee, "pos_orders.flat_fee"),

        vatCop,

        servingCop,

        flatTotalCop,

        totalCop,

        items,
      })
    } catch (error) {
      issue(
        issues,
        "invalid_order_amount",
        "pos_orders",
        error instanceof Error ? error.message : null,
      )
    }
  }

  const menuItems = db
    .prepare("SELECT id, price, original_price FROM menu_items ORDER BY id")
    .all()

  for (const item of menuItems) {
    try {
      products.push({
        ...item,

        priceCop: toCop(item.price, "menu_items.price"),

        originalPriceCop:
          item.original_price === null
            ? null
            : toCop(item.original_price, "menu_items.original_price"),
      })
    } catch (error) {
      issue(
        issues,
        "invalid_catalog_price",
        "menu_items",
        error instanceof Error ? error.message : null,
      )
    }
  }

  const settingRows = db
    .prepare("SELECT id, flat_fee_per_guest FROM operational_settings")
    .all()

  for (const setting of settingRows) {
    try {
      settings.push({
        ...setting,

        flatFeePerGuestCop: toCop(
          setting.flat_fee_per_guest,
          "operational_settings.flat_fee_per_guest",
        ),
      })
    } catch (error) {
      issue(
        issues,
        "invalid_operational_setting",
        "operational_settings",
        error instanceof Error ? error.message : null,
      )
    }
  }

  return {
    issues,

    products,

    orderItems,

    orders,

    settings,

    closedPaidCount: ordersRows.filter(
      (order) => order.status === "closed" && order.billing_status === "paid",
    ).length,

    nonterminalCount: orders.length,

    itemCount: orderItems.length,
  }
}

function createFinanceTables(db) {
  db.exec(`
    CREATE TABLE legacy_money_conversion_audit (
      migration_version INTEGER NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      field_name TEXT NOT NULL,
      source_decimal_text TEXT NOT NULL,
      normalized_amount_cop INTEGER NOT NULL,
      delta_decimal_text TEXT NOT NULL,
      review_status TEXT NOT NULL DEFAULT 'converted' CHECK (review_status IN ('converted', 'review_required')),
      created_at TEXT NOT NULL,
      PRIMARY KEY (migration_version, entity_type, entity_id, field_name)
    );

    CREATE TABLE payments (
      payment_id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      method TEXT NOT NULL CHECK (method IN ('cash', 'card_terminal', 'bank_transfer')),
      amount_applied_cop INTEGER NOT NULL CHECK (amount_applied_cop > 0),
      amount_received_cop INTEGER NOT NULL CHECK (amount_received_cop >= 0),
      change_cop INTEGER NOT NULL DEFAULT 0 CHECK (change_cop >= 0),
      confirmation_source TEXT NOT NULL CHECK (confirmation_source IN ('cash_counted', 'cashier_manual')),
      external_reference TEXT,
      idempotency_key TEXT NOT NULL UNIQUE,
      cashier_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (payment_id, order_id),
      CHECK (amount_received_cop - change_cop = amount_applied_cop),
      CHECK (
        (method = 'cash' AND confirmation_source = 'cash_counted')
        OR
        (method IN ('card_terminal', 'bank_transfer') AND confirmation_source = 'cashier_manual')
      ),
      FOREIGN KEY (order_id) REFERENCES pos_orders(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (cashier_user_id) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TRIGGER payment_cannot_exceed_order_balance
    BEFORE INSERT ON payments
    WHEN COALESCE(
      (SELECT money_version FROM pos_orders WHERE id = NEW.order_id),
      0
    ) != 1
      OR COALESCE(
        (SELECT billing_status FROM pos_orders WHERE id = NEW.order_id),
        ''
      ) != 'payable'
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

    CREATE TABLE payment_reversals (
      reversal_id TEXT PRIMARY KEY,
      payment_id TEXT NOT NULL,
      order_id TEXT NOT NULL,
      amount_cop INTEGER NOT NULL CHECK (amount_cop > 0),
      reason_code TEXT NOT NULL CHECK (reason_code IN ('customer_refund', 'cashier_error', 'duplicate_payment', 'other')),
      reason_note TEXT,
      idempotency_key TEXT NOT NULL UNIQUE,
      created_by TEXT NOT NULL,
      authorized_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (payment_id, order_id) REFERENCES payments(payment_id, order_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (created_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (authorized_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TRIGGER payment_reversal_amount_limit
    BEFORE INSERT ON payment_reversals
    WHEN NEW.amount_cop + COALESCE(
      (SELECT SUM(amount_cop) FROM payment_reversals WHERE payment_id = NEW.payment_id),
      0
    ) > (SELECT amount_applied_cop FROM payments WHERE payment_id = NEW.payment_id)
    BEGIN
      SELECT RAISE(ABORT, 'reversal amount exceeds original payment');
    END;

    CREATE TRIGGER payments_immutable_update
    BEFORE UPDATE ON payments
    BEGIN
      SELECT RAISE(ABORT, 'payments are immutable');
    END;

    CREATE TRIGGER payments_immutable_delete
    BEFORE DELETE ON payments
    BEGIN
      SELECT RAISE(ABORT, 'payments are immutable');
    END;

    CREATE TRIGGER payment_reversals_immutable_update
    BEFORE UPDATE ON payment_reversals
    BEGIN
      SELECT RAISE(ABORT, 'payment reversals are immutable');
    END;

    CREATE TRIGGER payment_reversals_immutable_delete
    BEFORE DELETE ON payment_reversals
    BEGIN
      SELECT RAISE(ABORT, 'payment reversals are immutable');
    END;

    CREATE TABLE cash_sessions (
      cash_session_id TEXT PRIMARY KEY,
      cash_register_id TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('open', 'closed')),
      opening_amount_cop INTEGER NOT NULL CHECK (opening_amount_cop >= 0),
      expected_amount_cop INTEGER,
      counted_amount_cop INTEGER,
      difference_amount_cop INTEGER,
      opened_by TEXT NOT NULL,
      opened_at TEXT NOT NULL,
      closed_by TEXT,
      closed_at TEXT,
      CHECK (
        (
          status = 'open'
          AND closed_by IS NULL
          AND closed_at IS NULL
          AND expected_amount_cop IS NULL
          AND counted_amount_cop IS NULL
          AND difference_amount_cop IS NULL
        )
        OR
        (
          status = 'closed'
          AND closed_by IS NOT NULL
          AND closed_at IS NOT NULL
          AND expected_amount_cop IS NOT NULL
          AND counted_amount_cop IS NOT NULL
          AND difference_amount_cop IS NOT NULL
          AND difference_amount_cop = counted_amount_cop - expected_amount_cop
        )
      ),
      FOREIGN KEY (opened_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (closed_by) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE UNIQUE INDEX cash_sessions_one_open_per_register
      ON cash_sessions(cash_register_id)
      WHERE status = 'open';

    CREATE TABLE cash_movements (
      movement_id TEXT PRIMARY KEY,
      cash_session_id TEXT NOT NULL,
      payment_id TEXT,
      reversal_id TEXT,
      movement_type TEXT NOT NULL CHECK (movement_type IN ('payment', 'reversal', 'deposit', 'withdrawal', 'adjustment')),
      amount_cop INTEGER NOT NULL CHECK (amount_cop > 0),
      reason_code TEXT,
      actor_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      CHECK (movement_type IN ('payment', 'reversal') OR reason_code IS NOT NULL),
      CHECK (
        (movement_type = 'payment' AND payment_id IS NOT NULL AND reversal_id IS NULL)
        OR
        (movement_type = 'reversal' AND reversal_id IS NOT NULL AND payment_id IS NULL)
        OR
        (movement_type IN ('deposit', 'withdrawal', 'adjustment') AND payment_id IS NULL AND reversal_id IS NULL)
      ),
      FOREIGN KEY (cash_session_id) REFERENCES cash_sessions(cash_session_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (payment_id) REFERENCES payments(payment_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (reversal_id) REFERENCES payment_reversals(reversal_id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (actor_user_id) REFERENCES app_users(id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE TABLE sync_outbox (
      operation_id TEXT PRIMARY KEY,
      tenant_id TEXT NOT NULL,
      node_id TEXT NOT NULL,
      device_id TEXT,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      operation_type TEXT NOT NULL,
      payload_version INTEGER NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'acked', 'retryable_error', 'permanent_error', 'conflict')),
      attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
      error_code TEXT,
      created_at TEXT NOT NULL,
      last_attempt_at TEXT,
      acknowledged_at TEXT
    );

    CREATE INDEX sync_outbox_pending_created ON sync_outbox(status, created_at);
    CREATE INDEX payments_order_created ON payments(order_id, created_at);
    CREATE INDEX cash_movements_session_created ON cash_movements(cash_session_id, created_at);
    CREATE UNIQUE INDEX cash_movements_payment_once
      ON cash_movements(payment_id) WHERE payment_id IS NOT NULL;
    CREATE UNIQUE INDEX cash_movements_reversal_once
      ON cash_movements(reversal_id) WHERE reversal_id IS NOT NULL;

    CREATE TRIGGER cash_movement_only_for_cash_payment
    BEFORE INSERT ON cash_movements
    WHEN NEW.movement_type = 'payment'
      AND (SELECT method FROM payments WHERE payment_id = NEW.payment_id) != 'cash'
    BEGIN
      SELECT RAISE(ABORT, 'only cash payments create cash movements');
    END;

    CREATE TRIGGER cash_movement_only_for_cash_reversal
    BEFORE INSERT ON cash_movements
    WHEN NEW.movement_type = 'reversal'
      AND (
        SELECT payments.method
        FROM payment_reversals
        JOIN payments ON payments.payment_id = payment_reversals.payment_id
        WHERE payment_reversals.reversal_id = NEW.reversal_id
      ) != 'cash'
    BEGIN
      SELECT RAISE(ABORT, 'only cash reversals create cash movements');
    END;

    CREATE TRIGGER cash_movements_immutable_update
    BEFORE UPDATE ON cash_movements
    BEGIN
      SELECT RAISE(ABORT, 'cash movements are immutable');
    END;

    CREATE TRIGGER cash_movements_immutable_delete
    BEFORE DELETE ON cash_movements
    BEGIN
      SELECT RAISE(ABORT, 'cash movements are immutable');
    END;
  `)
}

function insertAudit(
  db,
  entityType,
  entityId,
  fieldName,
  sourceValue,
  normalizedValue,
  createdAt,
) {
  db.prepare(`
    INSERT INTO legacy_money_conversion_audit (
      migration_version, entity_type, entity_id, field_name, source_decimal_text,
      normalized_amount_cop, delta_decimal_text, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    MIGRATION_VERSION,

    entityType,

    entityId,

    fieldName,

    String(sourceValue),

    normalizedValue,

    amountDelta(normalizedValue, sourceValue),

    createdAt,
  )
}

function applyPlan(db, plan) {
  const now = new Date().toISOString()

  const updateProduct = db.prepare(`
    UPDATE menu_items SET price_cop = ?, original_price_cop = ? WHERE id = ?
  `)

  const updateSetting = db.prepare(`
    UPDATE operational_settings SET flat_fee_per_guest_cop = ? WHERE id = ?
  `)

  const updateItem = db.prepare(`
    UPDATE pos_order_items SET unit_price_cop = ?, line_subtotal_amount_cop = ? WHERE id = ?
  `)

  const updateOrder = db.prepare(`
    UPDATE pos_orders
    SET discount_value_cop = ?, discount_amount_cop = ?, flat_fee_cop = ?,
      subtotal_amount_cop = ?, vat_amount_cop = ?, serving_amount_cop = ?,
      flat_total_amount_cop = ?, total_amount_cop = ?, money_version = 1
    WHERE id = ?
  `)

  for (const product of plan.products) {
    updateProduct.run(product.priceCop, product.originalPriceCop, product.id)

    insertAudit(
      db,
      "menu_item",
      product.id,
      "price",
      product.price,
      product.priceCop,
      now,
    )

    if (product.original_price !== null) {
      insertAudit(
        db,
        "menu_item",
        product.id,
        "original_price",
        product.original_price,
        product.originalPriceCop,
        now,
      )
    }
  }

  for (const setting of plan.settings) {
    updateSetting.run(setting.flatFeePerGuestCop, setting.id)

    insertAudit(
      db,
      "operational_setting",
      String(setting.id),
      "flat_fee_per_guest",
      setting.flat_fee_per_guest,
      setting.flatFeePerGuestCop,
      now,
    )
  }

  for (const item of plan.orderItems) {
    updateItem.run(item.normalizedUnit, item.normalizedLine, item.id)

    insertAudit(
      db,
      "pos_order_item",
      item.id,
      "unit_price_snapshot",
      item.unit_price_snapshot,
      item.normalizedUnit,
      now,
    )

    insertAudit(
      db,
      "pos_order_item",
      item.id,
      "line_subtotal_amount",
      item.line_subtotal_amount,
      item.normalizedLine,
      now,
    )
  }

  for (const order of plan.orders) {
    updateOrder.run(
      order.discountValueCop,

      order.discountCop,

      order.flatFeeCop,

      order.subtotalCop,

      order.vatCop,

      order.servingCop,

      order.flatTotalCop,

      order.totalCop,

      order.id,
    )

    for (const [sourceField, , normalizedProperty] of ORDER_MONEY_FIELDS) {
      insertAudit(
        db,
        "pos_order",
        order.id,
        sourceField,
        order[sourceField],
        order[normalizedProperty],
        now,
      )
    }

    if (order.discount_type === "fixed") {
      insertAudit(
        db,
        "pos_order",
        order.id,
        "discount_value",
        order.discount_value,
        order.discountValueCop,
        now,
      )
    }
  }

  return {
    productsConverted: plan.products.length,

    settingsConverted: plan.settings.length,

    nonterminalOrdersConverted: plan.orders.length,

    orderItemsConverted: plan.orderItems.length,

    closedPaidOrdersPreserved: plan.closedPaidCount,

    auditRowsCreated: db
      .prepare(`
      SELECT COUNT(*) AS count FROM legacy_money_conversion_audit WHERE migration_version = ?
    `)
      .get(MIGRATION_VERSION).count,
  }
}

export default {
  version: 2,

  name: "finance-cop-and-payment-ledger",

  up(db) {
    const plan = buildPlan(db)

    if (plan.issues.length > 0) {
      const issueCounts = plan.issues.reduce((counts, { code }) => {
        counts[code] = (counts[code] ?? 0) + 1

        return counts
      }, {})

      const issueDetails = plan.issues

        .filter(({ detail }) => detail !== null)

        .slice(0, 10)

        .map(({ code, entityType, detail }) => ({ code, entityType, detail }))

      throw new Error(
        `Money reconciliation blocked: ${JSON.stringify({ issueCounts, issueDetails })}`,
      )
    }

    addMoneyColumns(db)

    createFinanceTables(db)

    return applyPlan(db, plan)
  },
}
