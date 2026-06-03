const db = require('../src/config/database');
const {DEFAULT_SLOTS, DEFAULT_FLOAT} = require('../src/config/seedData');

console.log('[seed] Seeding database...');

const upsertSlot = db.prepare(`
  INSERT INTO slots (slot_id, item_name, price_cents, stock)
  VALUES (@slotId, @itemName, @priceCents, @stock)
  ON CONFLICT(slot_id) DO UPDATE SET
    item_name = excluded.item_name,
    price_cents = excluded.price_cents,
    stock = excluded.stock
`);

const setFloat = db.prepare(`
  UPDATE coin_float SET quantity = ? WHERE denomination = ?
`);

const seedAll = db.transaction(() => {
  for (const slot of DEFAULT_SLOTS) {
    upsertSlot.run(slot);
    console.log(` [slot] ${slot.slotId} — ${slot.itemName} @ ${slot.priceCents}¢ x ${slot.stock}`);
  }

  for (const [denom, qty] of Object.entries(DEFAULT_FLOAT)) {
    setFloat.run(qty, parseInt(denom, 10));
    console.log(` [float] ${denom}¢ x ${qty}`);
  }
});

seedAll();
console.log('[seed] Done. Run "npm start" to launch the server.');
