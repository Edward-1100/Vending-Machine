process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/config/database');
const {_clearSessions} = require('../../src/services/transactionService');

beforeEach(() => {
  _clearSessions();
  db.prepare('DELETE FROM slots').run();
  db.prepare('UPDATE coin_float SET quantity = 0').run();

  db.prepare('INSERT INTO slots VALUES (?, ?, ?, ?)').run('A1', 'Water', 75, 5);
  db.prepare('UPDATE coin_float SET quantity = 10 WHERE denomination = 25').run();
  db.prepare('UPDATE coin_float SET quantity = 10 WHERE denomination = 5').run();
});

describe('Integration - transaction flow -> DB state', () => {

  test('IT-01: full transaction updates float and persists transaction row', async () => {
    const startRes = await request(app)
      .post('/transaction/start').send({slotId: 'A1'});
    expect(startRes.status).toBe(200);
    const {sessionId} = startRes.body;

    const coinRes = await request(app)
      .post('/transaction/insert-coin').send({sessionId, coinCents: 100});
    expect(coinRes.status).toBe(200);
    expect(coinRes.body.insertedCents).toBe(100);

    const confirmRes = await request(app)
      .post('/transaction/confirm').send({sessionId});
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.outcome).toBe('dispensed');
    expect(confirmRes.body.changeReturnedCents).toBe(25);

    const slot = db.prepare('SELECT stock FROM slots WHERE slot_id = ?').get('A1');
    expect(slot.stock).toBe(4);

    const float25 = db.prepare('SELECT quantity FROM coin_float WHERE denomination = 25').get();
    expect(float25.quantity).toBe(9);

    const float100 = db.prepare('SELECT quantity FROM coin_float WHERE denomination = 100').get();
    expect(float100.quantity).toBe(1);

    const tx = db.prepare('SELECT * FROM transactions ORDER BY id DESC LIMIT 1').get();
    expect(tx.outcome).toBe('dispensed');
    expect(tx.paid_cents).toBe(100);
    expect(tx.change_returned_cents).toBe(25);
    expect(tx.slot_id).toBe('A1');
  });

  test('IT-02: cannot_make_change leaves float and stock unchanged', async () => {
    db.prepare('UPDATE coin_float SET quantity = 0').run();

    const startRes = await request(app)
      .post('/transaction/start').send({slotId: 'A1'});
    const {sessionId } = startRes.body;

    await request(app)
      .post('/transaction/insert-coin').send({sessionId, coinCents: 100});

    const confirmRes = await request(app)
      .post('/transaction/confirm').send({sessionId});
    expect(confirmRes.body.outcome).toBe('cannot_make_change');
    expect(confirmRes.body.refundedCents).toBe(100);

    const slot = db.prepare('SELECT stock FROM slots WHERE slot_id = ?').get('A1');
    expect(slot.stock).toBe(5);

    const float100 = db.prepare('SELECT quantity FROM coin_float WHERE denomination = 100').get();
    expect(float100.quantity).toBe(0);
  });

  test('IT-03: GET /transaction/history returns persisted records', async () => {
    for (let i = 0; i < 2; i++) {
      const {body: {sessionId}} = await request(app)
        .post('/transaction/start').send({slotId: 'A1' });
      await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
      await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
      await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
      await request(app).post('/transaction/confirm').send({sessionId});
    }

    const historyRes = await request(app).get('/transaction/history');
    expect(historyRes.status).toBe(200);
    const dispensed = historyRes.body.filter(t => t.outcome === 'dispensed');
    expect(dispensed.length).toBeGreaterThanOrEqual(2);
  });
});
