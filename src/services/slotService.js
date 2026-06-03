const db = require('../config/database');

function getSlots() {
  const rows = db.prepare(`
    SELECT slot_id AS slotId, item_name AS itemName,
           price_cents AS priceCents, stock
    FROM slots
    ORDER BY slot_id
  `).all();
  return rows;
}

function getSlotById(slotId) {
  const row = db.prepare(`
    SELECT slot_id AS slotId, item_name AS itemName,
           price_cents AS priceCents, stock
    FROM slots WHERE slot_id = ?
  `).get(slotId);
  return row;
}

function restock({slotId, itemName, priceCents, addStock = 0, coinsToAdd = {}}) {
  if (priceCents < 25 || priceCents > 500) {
    const err = new Error('Invalid price. Must be between 25 and 500 cents.');
    err.status = 400;
    throw err;
  }

  const upsertSlot = db.prepare(`
    INSERT INTO slots (slot_id, item_name, price_cents, stock)
    VALUES (@slotId, @itemName, @priceCents, @addStock)
    ON CONFLICT(slot_id) DO UPDATE SET
      item_name = excluded.item_name,
      price_cents = excluded.price_cents,
      stock = stock + excluded.stock
  `);

  const addCoin = db.prepare(`
    UPDATE coin_float SET quantity = quantity + ? WHERE denomination = ?
  `);

  const runRestock = db.transaction(() => {
    upsertSlot.run({slotId, itemName, priceCents, addStock});

    for (const [denom, qty] of Object.entries(coinsToAdd)) {
      const denomInt = parseInt(denom, 10);
      const qtyInt = parseInt(qty, 10);
      if (qtyInt > 0) addCoin.run(qtyInt, denomInt);
    }
  });

  runRestock();

  const updated = getSlotById(slotId);
  return {slotId: updated.slotId, stock: updated.stock};
}

function getFloat() {
  const rows = db.prepare('SELECT denomination, quantity FROM coin_float').all();
  const map = {};
  for (const row of rows) map[row.denomination] = row.quantity;
  return map;
}

module.exports = {getSlots, getSlotById, restock, getFloat};
