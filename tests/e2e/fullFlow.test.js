process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../../src/app');
const db = require('../../src/config/database');
const {_clearSessions} = require('../../src/services/transactionService');

beforeAll(() => {
  db.prepare('DELETE FROM slots').run();
  db.prepare('UPDATE coin_float SET quantity = 0').run();

  db.prepare('INSERT INTO slots VALUES (?, ?, ?, ?)').run('A1', 'Water', 75, 5);
  db.prepare('INSERT INTO slots VALUES (?, ?, ?, ?)').run('B1', 'Cola', 125, 3);
  db.prepare('INSERT INTO slots VALUES (?, ?, ?, ?)').run('C1', 'Chips', 200, 2);
  db.prepare('INSERT INTO slots VALUES (?, ?, ?, ?)').run('X1', 'OutOfStock', 100, 0);

  db.prepare('UPDATE coin_float SET quantity = 20 WHERE denomination = 5').run();
  db.prepare('UPDATE coin_float SET quantity = 20 WHERE denomination = 10').run();
  db.prepare('UPDATE coin_float SET quantity = 20 WHERE denomination = 25').run();
  db.prepare('UPDATE coin_float SET quantity = 10 WHERE denomination = 100').run();
  db.prepare('UPDATE coin_float SET quantity = 5  WHERE denomination = 200').run();
});

beforeEach(() => _clearSessions());

describe('E2E-01 - Happy path: complete purchase with change', () => {

  test('Step 1: GET /slots returns all stocked items', async () => {
    const res = await request(app).get('/slots');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const a1 = res.body.find(s => s.slotId === 'A1');
    expect(a1).toBeDefined();
    expect(a1.priceCents).toBe(75);
    expect(a1.stock).toBe(5);
  });

  test('Full E2E: buy Water (75¢) with $1, get 25¢ change, verify all side effects', async () => {
    const startRes = await request(app)
      .post('/transaction/start').send({slotId: 'A1'});
    expect(startRes.status).toBe(200);
    expect(startRes.body.sessionId).toBeDefined();
    const {sessionId} = startRes.body;

    const coinRes = await request(app)
      .post('/transaction/insert-coin').send({sessionId, coinCents: 100});
    expect(coinRes.status).toBe(200);
    expect(coinRes.body.insertedCents).toBe(100);
    expect(coinRes.body.remaining).toBe(0);

    const confirmRes = await request(app)
      .post('/transaction/confirm').send({sessionId});
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.outcome).toBe('dispensed');
    expect(confirmRes.body.itemName).toBe('Water');
    expect(confirmRes.body.changeReturnedCents).toBe(25);

    const slotsRes = await request(app).get('/slots');
    const a1After = slotsRes.body.find(s => s.slotId === 'A1');
    expect(a1After.stock).toBe(4);

    const histRes = await request(app).get('/transaction/history');
    expect(histRes.status).toBe(200);
    const lastTx = histRes.body[0];
    expect(lastTx.outcome).toBe('dispensed');
    expect(lastTx.slotId).toBe('A1');
    expect(lastTx.paidCents).toBe(100);
    expect(lastTx.changeReturnedCents).toBe(25);
  });
});

describe('E2E-02 - Decision table: all five outcomes', () => {

  test('Rule R1: out_of_stock', async () => {
    const res = await request(app)
      .post('/transaction/start').send({slotId: 'X1'});
    expect(res.body.outcome).toBe('out_of_stock');
  });

  test('Rule R2: insufficient_funds', async () => {
    const {body: {sessionId}} = await request(app)
      .post('/transaction/start').send({slotId: 'B1'});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 100});
    const res = await request(app).post('/transaction/confirm').send({sessionId});
    expect(res.body.outcome).toBe('insufficient_funds');
    expect(res.body.refundedCents).toBe(100);
  });

  test('Rule R3: cannot_make_change', async () => {
    db.prepare('UPDATE coin_float SET quantity = 0').run();

    const {body: {sessionId}} = await request(app)
      .post('/transaction/start').send({slotId: 'B1'});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 200});
    const res = await request(app).post('/transaction/confirm').send({sessionId});
    expect(res.body.outcome).toBe('cannot_make_change');
    expect(res.body.refundedCents).toBe(200);

    db.prepare('UPDATE coin_float SET quantity = 20 WHERE denomination = 5').run();
    db.prepare('UPDATE coin_float SET quantity = 20 WHERE denomination = 25').run();
    db.prepare('UPDATE coin_float SET quantity = 10 WHERE denomination = 100').run();
  });

  test('Rule R4: dispensed with change', async () => {
    const {body: {sessionId}} = await request(app)
      .post('/transaction/start').send({slotId: 'A1'});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 100});
    const res = await request(app).post('/transaction/confirm').send({sessionId});
    expect(res.body.outcome).toBe('dispensed');
    expect(res.body.changeReturnedCents).toBeGreaterThan(0);
  });

  test('Rule R5: dispensed with zero change (exact payment)', async () => {
    const {body: {sessionId}} = await request(app)
      .post('/transaction/start').send({slotId: 'A1'});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
    await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 25});
    const res = await request(app).post('/transaction/confirm').send({sessionId});
    expect(res.body.outcome).toBe('dispensed');
    expect(res.body.changeReturnedCents).toBe(0);
  });
});

describe('E2E-03 - EP: coin denomination classes', () => {

  let sessionId;

  beforeEach(async () => {
    const {body } = await request(app)
      .post('/transaction/start').send({slotId: 'C1'});
    sessionId = body.sessionId;
  });

  test('EP-V1: 5¢ (valid class - nickel) is accepted', async () => {
    const res = await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 5});
    expect(res.status).toBe(200);
  });

  test('EP-V2: 200¢ (valid class - toonie) is accepted', async () => {
    const res = await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 200});
    expect(res.status).toBe(200);
  });

  test('EP-I1: 1¢ (invalid - penny) is rejected', async () => {
    const res = await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 1});
    expect(res.status).toBe(400);
    expect(res.body.outcome).toBe('refunded');
  });

  test('EP-I2: 7¢ (invalid - non-denomination) is rejected', async () => {
    const res = await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: 7});
    expect(res.status).toBe(400);
  });

  test('EP-I3: -25¢ (invalid - negative) is rejected', async () => {
    const res = await request(app).post('/transaction/insert-coin').send({sessionId, coinCents: -25});
    expect(res.status).toBe(400);
  });
});
