const {v4: uuidv4} = require('uuid');
const db = require('../config/database');
const {makeChange, VALID_DENOMINATIONS} = require('./changeService');

const sessions = new Map();

function startTransaction(slotId) {
  const slot = db.prepare(
    'SELECT slot_id, item_name, price_cents, stock FROM slots WHERE slot_id = ?'
  ).get(slotId);

  if (!slot) {
    const err = new Error(`Slot ${slotId} not found.`);
    err.status = 404;
    throw err;
  }

  if (slot.stock === 0) {
    db.prepare(`
      INSERT INTO transactions (slot_id, paid_cents, change_returned_cents, outcome)
      VALUES (?, 0, 0, 'out_of_stock')
    `).run(slotId);

    const err = new Error(`Slot ${slotId} is out of stock.`);
    err.status = 200;
    err.outcome = 'out_of_stock';
    throw err;
  }

  const sessionId = uuidv4();
  sessions.set(sessionId, {
    sessionId,
    slotId,
    itemName: slot.item_name,
    priceCents: slot.price_cents,
    insertedCents: 0,
    coins: [],
  });

  return {
    sessionId,
    slotId,
    itemName: slot.item_name,
    priceCents: slot.price_cents,
    insertedCents: 0,
  };
}

function insertCoin(sessionId, coinCents) {
  const session = _requireSession(sessionId);

  if (!VALID_DENOMINATIONS.includes(coinCents)) {
    const err = new Error('Invalid denomination. Coin returned.');
    err.status = 400;
    err.outcome = 'refunded';
    throw err;
  }

  session.insertedCents += coinCents;

  const existing = session.coins.find(c => c.denomination === coinCents);
  if (existing) {
    existing.qty += 1;
  } else {
    session.coins.push({denomination: coinCents, qty: 1});
  }

  return {
    sessionId,
    insertedCents: session.insertedCents,
    priceCents: session.priceCents,
    remaining: Math.max(0, session.priceCents - session.insertedCents),
  };
}

function confirmTransaction(sessionId) {
  const session = _requireSession(sessionId);
  sessions.delete(sessionId);

  const {slotId, itemName, priceCents, insertedCents, coins} = session;

  const slot = db.prepare('SELECT stock FROM slots WHERE slot_id = ?').get(slotId);
  if (!slot || slot.stock === 0) {
    _recordTransaction(slotId, insertedCents, 0, 'out_of_stock');
    return {outcome: 'out_of_stock', refundedCents: insertedCents};
  }

  if (insertedCents < priceCents) {
    _recordTransaction(slotId, insertedCents, 0, 'insufficient_funds');
    return {outcome: 'insufficient_funds', insertedCents, priceCents, refundedCents: insertedCents};
  }

  const changeNeeded = insertedCents - priceCents;
  const floatMap = _getFloatMap();
  const {success, coinsUsed} = makeChange(changeNeeded, floatMap);

  if (!success) {
    _recordTransaction(slotId, insertedCents, 0, 'cannot_make_change');
    return {outcome: 'cannot_make_change', refundedCents: insertedCents};
  }

  const dispense = db.transaction(() => {
    db.prepare('UPDATE slots SET stock = stock - 1 WHERE slot_id = ?').run(slotId);

    for (const {denomination, qty} of coins) {
      db.prepare('UPDATE coin_float SET quantity = quantity + ? WHERE denomination = ?')
        .run(qty, denomination);
    }

    for (const [denom, qty] of Object.entries(coinsUsed)) {
      db.prepare('UPDATE coin_float SET quantity = quantity - ? WHERE denomination = ?')
        .run(qty, parseInt(denom, 10));
    }

    _recordTransaction(slotId, insertedCents, changeNeeded, 'dispensed');
  });

  dispense();

  return {
    outcome: 'dispensed',
    itemName,
    priceCents,
    paidCents: insertedCents,
    changeReturnedCents: changeNeeded,
  };
}

function getHistory(slotId) {
  const query = slotId
    ? `SELECT id, slot_id AS slotId, paid_cents AS paidCents,
              change_returned_cents AS changeReturnedCents,
              outcome, created_at AS createdAt
       FROM transactions WHERE slot_id = ? ORDER BY id DESC`
    : `SELECT id, slot_id AS slotId, paid_cents AS paidCents,
              change_returned_cents AS changeReturnedCents,
              outcome, created_at AS createdAt
       FROM transactions ORDER BY id DESC`;

  return slotId
    ? db.prepare(query).all(slotId)
    : db.prepare(query).all();
}

function _requireSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session) {
    const err = new Error('No active session found.');
    err.status = 404;
    throw err;
  }
  return session;
}

function _getFloatMap() {
  const rows = db.prepare('SELECT denomination, quantity FROM coin_float').all();
  const map = {};
  for (const row of rows) map[row.denomination] = row.quantity;
  return map;
}

function _recordTransaction(slotId, paidCents, changeReturnedCents, outcome) {
  db.prepare(`
    INSERT INTO transactions (slot_id, paid_cents, change_returned_cents, outcome)
    VALUES (?, ?, ?, ?)
  `).run(slotId, paidCents, changeReturnedCents, outcome);
}

function _clearSessions() {sessions.clear();}

module.exports = {
  startTransaction,
  insertCoin,
  confirmTransaction,
  getHistory,
  _clearSessions,
};
