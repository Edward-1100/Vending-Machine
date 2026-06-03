const {DatabaseSync} = require('node:sqlite');
const path = require('path');

process.removeAllListeners('warning');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../vending.db');
const raw = new DatabaseSync(DB_PATH);

raw.exec("PRAGMA journal_mode = WAL");
raw.exec("PRAGMA foreign_keys = ON");

raw.exec(`
  CREATE TABLE IF NOT EXISTS slots (
    slot_id TEXT PRIMARY KEY,
    item_name TEXT NOT NULL,
    price_cents INTEGER NOT NULL CHECK(price_cents >= 25 AND price_cents <= 500),
    stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0)
  );

  CREATE TABLE IF NOT EXISTS coin_float (
    denomination INTEGER PRIMARY KEY,
    quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0)
  );

  INSERT OR IGNORE INTO coin_float (denomination, quantity) VALUES
    (5, 0), (10, 0), (25, 0), (100, 0), (200, 0);

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slot_id TEXT NOT NULL,
    paid_cents INTEGER NOT NULL,
    change_returned_cents INTEGER NOT NULL DEFAULT 0,
    outcome TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function normalise(val) {
  if (Array.isArray(val)) return val.map(r => Object.assign({}, r));
  if (val && typeof val === 'object') return Object.assign({}, val);
  return val;
}

const db = {
  prepare(sql) {
    const stmt = raw.prepare(sql);
    return {
      run(...args) {return stmt.run(...args);},
      get(...args) {return normalise(stmt.get(...args));},
      all(...args) {return normalise(stmt.all(...args));},
    };
  },

  exec(sql) {raw.exec(sql);},

  transaction(fn) {
    return function(...args) {
      raw.exec('BEGIN');
      try {
        const result = fn(...args);
        raw.exec('COMMIT');
        return result;
      } catch (err) {
        raw.exec('ROLLBACK');
        throw err;
      }
    };
  },
};

module.exports = db;
