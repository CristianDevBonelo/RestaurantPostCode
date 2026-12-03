import { randomUUID } from "node:crypto"

export const MAIN_CASH_REGISTER_ID = "main"

function serviceError(message, statusCode) {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

function requireCopAmount(value, label, { allowZero = false } = {}) {
  const amount = Number(value)
  if (
    !Number.isSafeInteger(amount) ||
    amount < (allowZero ? 0 : 1)
  ) {
    throw serviceError(`${label} debe ser un valor entero válido en COP.`, 400)
  }
  return amount
}

function createId(prefix) {
  return `${prefix}-${randomUUID()}`
}

function expectedCashForSession(db, session) {
  const movements = db
    .prepare(`
      SELECT COALESCE(SUM(
        CASE movement_type
          WHEN 'payment' THEN amount_cop
          WHEN 'deposit' THEN amount_cop
          WHEN 'reversal' THEN -amount_cop
          WHEN 'withdrawal' THEN -amount_cop
          ELSE 0
        END
      ), 0) AS movement_total_cop
      FROM cash_movements
      WHERE cash_session_id = ?
    `)
    .get(session.cash_session_id)

  return session.opening_amount_cop + movements.movement_total_cop
}

function mapCashSession(db, row) {
  if (!row) {
    return null
  }

  return {
    id: row.cash_session_id,
    registerId: row.cash_register_id,
    status: row.status,
    openingAmountCop: row.opening_amount_cop,
    expectedAmountCop:
      row.status === "open"
        ? expectedCashForSession(db, row)
        : row.expected_amount_cop,
    countedAmountCop: row.counted_amount_cop ?? undefined,
    differenceAmountCop: row.difference_amount_cop ?? undefined,
    openedBy: row.opened_by,
    openedAt: row.opened_at,
    closedBy: row.closed_by ?? undefined,
    closedAt: row.closed_at ?? undefined,
  }
}

function recordAuditEvent(db, { actorUserId, action, entityType, entityId, metadata, timestamp }) {
  db.prepare(`
    INSERT INTO audit_events (
      event_id, actor_user_id, action, entity_type, entity_id, metadata_redacted, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    createId("audit"),
    actorUserId,
    action,
    entityType,
    entityId,
    JSON.stringify(metadata),
    timestamp,
  )
}

export function getOpenCashSession(db, registerId = MAIN_CASH_REGISTER_ID) {
  const row = db
    .prepare(`
      SELECT *
      FROM cash_sessions
      WHERE cash_register_id = ? AND status = 'open'
      LIMIT 1
    `)
    .get(registerId)

  return mapCashSession(db, row)
}

export function openCashSession(db, { openingAmountCop, cashierUserId, timestamp }) {
  const openingAmount = requireCopAmount(openingAmountCop, "El saldo de apertura", {
    allowZero: true,
  })

  return db.transaction(() => {
    if (getOpenCashSession(db)) {
      throw serviceError("Ya existe una sesión abierta para la caja principal.", 409)
    }

    const sessionId = createId("cash-session")
    db.prepare(`
      INSERT INTO cash_sessions (
        cash_session_id, cash_register_id, status, opening_amount_cop,
        opened_by, opened_at
      ) VALUES (?, ?, 'open', ?, ?, ?)
    `).run(
      sessionId,
      MAIN_CASH_REGISTER_ID,
      openingAmount,
      cashierUserId,
      timestamp,
    )

    recordAuditEvent(db, {
      actorUserId: cashierUserId,
      action: "cash.session.opened",
      entityType: "cash_session",
      entityId: sessionId,
      metadata: { openingAmountCop: openingAmount },
      timestamp,
    })

    return getOpenCashSession(db)
  })()
}

export function closeCashSession(
  db,
  { sessionId, countedAmountCop, cashierUserId, timestamp },
) {
  const countedAmount = requireCopAmount(countedAmountCop, "El efectivo contado", {
    allowZero: true,
  })

  return db.transaction(() => {
    const session = db
      .prepare(`
        SELECT *
        FROM cash_sessions
        WHERE cash_session_id = ? AND status = 'open'
      `)
      .get(sessionId)

    if (!session) {
      throw serviceError("La sesión de caja no existe o ya fue cerrada.", 409)
    }

    const expectedAmount = expectedCashForSession(db, session)
    const differenceAmount = countedAmount - expectedAmount

    db.prepare(`
      UPDATE cash_sessions
      SET status = 'closed', expected_amount_cop = ?, counted_amount_cop = ?,
        difference_amount_cop = ?, closed_by = ?, closed_at = ?
      WHERE cash_session_id = ? AND status = 'open'
    `).run(
      expectedAmount,
      countedAmount,
      differenceAmount,
      cashierUserId,
      timestamp,
      sessionId,
    )

    recordAuditEvent(db, {
      actorUserId: cashierUserId,
      action: "cash.session.closed",
      entityType: "cash_session",
      entityId: sessionId,
      metadata: {
        expectedAmountCop: expectedAmount,
        countedAmountCop: countedAmount,
        differenceAmountCop: differenceAmount,
      },
      timestamp,
    })

    return mapCashSession(
      db,
      db.prepare("SELECT * FROM cash_sessions WHERE cash_session_id = ?").get(sessionId),
    )
  })()
}

function normalizeTenders(tenders) {
  if (!Array.isArray(tenders) || tenders.length === 0 || tenders.length > 10) {
    throw serviceError("Agrega entre uno y diez medios de pago.", 400)
  }

  const keys = new Set()
  return tenders.map((tender) => {
    const method = String(tender?.method ?? "")
    if (!["cash", "card_terminal", "bank_transfer"].includes(method)) {
      throw serviceError("Uno de los medios de pago no es válido.", 400)
    }

    const amountAppliedCop = requireCopAmount(
      tender?.amountAppliedCop,
      "El valor aplicado",
    )
    const idempotencyKey = String(tender?.idempotencyKey ?? "").trim()
    if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
      throw serviceError("La clave idempotente del pago no es válida.", 400)
    }
    if (keys.has(idempotencyKey)) {
      throw serviceError("Cada medio de pago debe tener una clave idempotente distinta.", 400)
    }
    keys.add(idempotencyKey)

    if (method === "cash") {
      const amountReceivedCop = requireCopAmount(
        tender?.amountReceivedCop,
        "El efectivo recibido",
        { allowZero: true },
      )
      if (amountReceivedCop < amountAppliedCop) {
        throw serviceError("El efectivo recibido no puede ser menor al valor aplicado.", 400)
      }

      return {
        method,
        amountAppliedCop,
        amountReceivedCop,
        changeCop: amountReceivedCop - amountAppliedCop,
        confirmationSource: "cash_counted",
        externalReference: null,
        idempotencyKey,
      }
    }

    if (tender?.confirmed !== true) {
      throw serviceError("Confirma que el pago electrónico fue recibido antes de registrarlo.", 400)
    }

    return {
      method,
      amountAppliedCop,
      amountReceivedCop: amountAppliedCop,
      changeCop: 0,
      confirmationSource: "cashier_manual",
      externalReference: String(tender?.externalReference ?? "").trim() || null,
      idempotencyKey,
    }
  })
}

function getNetPaidAmount(db, orderId) {
  return db.prepare(`
    SELECT
      COALESCE((SELECT SUM(amount_applied_cop) FROM payments WHERE order_id = ?), 0)
      - COALESCE((SELECT SUM(amount_cop) FROM payment_reversals WHERE order_id = ?), 0)
      AS amount_cop
  `).get(orderId, orderId).amount_cop
}

function matchExistingTender(existing, orderId, tender) {
  return existing
    && existing.order_id === orderId
    && existing.method === tender.method
    && existing.amount_applied_cop === tender.amountAppliedCop
    && existing.amount_received_cop === tender.amountReceivedCop
    && existing.change_cop === tender.changeCop
    && (existing.external_reference ?? null) === tender.externalReference
}

export function recordOrderPayments(
  db,
  { orderId, tenders: tenderInput, cashierUserId, cashierName, timestamp },
) {
  const tenders = normalizeTenders(tenderInput)
  const requestedAmount = tenders.reduce(
    (sum, tender) => sum + tender.amountAppliedCop,
    0,
  )
  if (!Number.isSafeInteger(requestedAmount)) {
    throw serviceError("La suma de los pagos supera el rango seguro de COP.", 400)
  }

  return db.transaction(() => {
    const existingTenders = tenders.map((tender) =>
      db.prepare("SELECT * FROM payments WHERE idempotency_key = ?")
        .get(tender.idempotencyKey),
    )
    const existingCount = existingTenders.filter(Boolean).length

    if (existingCount > 0) {
      if (
        existingCount !== tenders.length
        || existingTenders.some((existing, index) =>
          !matchExistingTender(existing, orderId, tenders[index]),
        )
      ) {
        throw serviceError(
          "La solicitud reutiliza una clave de pago con datos distintos o incompletos.",
          409,
        )
      }

      const order = db.prepare("SELECT * FROM pos_orders WHERE id = ?").get(orderId)
      if (!order) {
        throw serviceError("La cuenta seleccionada no existe.", 404)
      }
      const paidAmountCop = getNetPaidAmount(db, orderId)
      return {
        idempotent: true,
        paymentIds: existingTenders.map(({ payment_id }) => payment_id),
        paidAmountCop,
        balanceDueCop: Math.max(0, order.total_amount_cop - paidAmountCop),
        closed: order.status === "closed",
      }
    }

    const order = db.prepare("SELECT * FROM pos_orders WHERE id = ?").get(orderId)
    if (!order) {
      throw serviceError("La cuenta seleccionada no existe.", 404)
    }
    if (
      order.status !== "served"
      || !["payable", "partially_paid"].includes(order.billing_status)
      || order.money_version !== 1
    ) {
      throw serviceError("Solo puedes cobrar pedidos entregados y habilitados para cobro.", 409)
    }

    if (!getOpenCashSession(db)) {
      throw serviceError("Abre la caja principal antes de registrar pagos.", 409)
    }

    const paidBeforeCop = getNetPaidAmount(db, orderId)
    const balanceBeforeCop = order.total_amount_cop - paidBeforeCop
    if (requestedAmount > balanceBeforeCop) {
      throw serviceError("El total de los medios de pago supera el saldo pendiente.", 409)
    }

    const paymentIds = []
    for (const tender of tenders) {
      const paymentId = createId("payment")
      db.prepare(`
        INSERT INTO payments (
          payment_id, order_id, method, amount_applied_cop, amount_received_cop,
          change_cop, confirmation_source, external_reference, idempotency_key,
          cashier_user_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        paymentId,
        orderId,
        tender.method,
        tender.amountAppliedCop,
        tender.amountReceivedCop,
        tender.changeCop,
        tender.confirmationSource,
        tender.externalReference,
        tender.idempotencyKey,
        cashierUserId,
        timestamp,
      )
      paymentIds.push(paymentId)

      if (tender.method === "cash") {
        db.prepare(`
          INSERT INTO cash_movements (
            movement_id, cash_session_id, payment_id, movement_type,
            amount_cop, actor_user_id, created_at
          ) VALUES (?, ?, ?, 'payment', ?, ?, ?)
        `).run(
          createId("cash-movement"),
          getOpenCashSession(db).id,
          paymentId,
          tender.amountAppliedCop,
          cashierUserId,
          timestamp,
        )
      }

      recordAuditEvent(db, {
        actorUserId: cashierUserId,
        action: "order.payment.recorded",
        entityType: "payment",
        entityId: paymentId,
        metadata: {
          orderId,
          method: tender.method,
          amountAppliedCop: tender.amountAppliedCop,
        },
        timestamp,
      })
    }

    const paidAmountCop = paidBeforeCop + requestedAmount
    const balanceDueCop = order.total_amount_cop - paidAmountCop
    const closed = balanceDueCop === 0
    const nextBillingStatus = closed ? "paid" : "partially_paid"

    db.prepare(`
      UPDATE pos_orders
      SET billing_status = ?, status = ?, paid_at = ?, closed_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      nextBillingStatus,
      closed ? "closed" : "served",
      closed ? timestamp : null,
      closed ? timestamp : null,
      timestamp,
      orderId,
    )

    const historyNote = closed
      ? "Saldo liquidado en caja."
      : `Abono registrado en caja. Saldo pendiente: ${balanceDueCop} COP.`
    db.prepare(`
      INSERT INTO pos_order_status_history (
        id, order_id, from_status, to_status, changed_by, source, note, created_at
      ) VALUES (?, ?, ?, ?, ?, 'pos', ?, ?)
    `).run(
      createId("hist"),
      orderId,
      order.status,
      closed ? "closed" : order.status,
      cashierName,
      historyNote,
      timestamp,
    )

    if (closed && order.table_id) {
      const remainingAccounts = db.prepare(`
        SELECT id
        FROM pos_orders
        WHERE table_id = ? AND status != 'closed'
        ORDER BY account_index ASC, opened_at ASC
      `).all(order.table_id)

      if (remainingAccounts.length === 0) {
        db.prepare(`
          UPDATE dining_tables
          SET status = 'available', active_order_id = NULL, waiter = NULL,
            reserved_for = NULL, reserved_at = NULL, updated_at = ?
          WHERE id = ?
        `).run(timestamp, order.table_id)
      } else {
        db.prepare(`
          UPDATE dining_tables
          SET status = 'occupied', active_order_id = ?, updated_at = ?
          WHERE id = ?
        `).run(remainingAccounts[0].id, timestamp, order.table_id)
      }
    }

    return {
      idempotent: false,
      paymentIds,
      paidAmountCop,
      balanceDueCop,
      closed,
    }
  })()
}
