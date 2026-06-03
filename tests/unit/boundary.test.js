process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('../../src/app');

describe('BVA - priceCents boundary [25, 500]', () => {

  test('BT-01: priceCents = 24 (min-1) is rejected with 400', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA1', itemName: 'Test', priceCents: 24, addStock: 1});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/25/);
  });

  test('BT-02: priceCents = 25 (min) is accepted with 200', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA2', itemName: 'Test', priceCents: 25, addStock: 1});
    expect(res.status).toBe(200);
    expect(res.body.slotId).toBe('BVA2');
  });

  test('BT-03: priceCents = 26 (min+1) is accepted with 200', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA3', itemName: 'Test', priceCents: 26, addStock: 1});
    expect(res.status).toBe(200);
  });

  test('BT-04: priceCents = 499 (max-1) is accepted with 200', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA4', itemName: 'Test', priceCents: 499, addStock: 1});
    expect(res.status).toBe(200);
  });

  test('BT-05: priceCents = 500 (max) is accepted with 200', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA5', itemName: 'Test', priceCents: 500, addStock: 1});
    expect(res.status).toBe(200);
  });

  test('BT-06: priceCents = 501 (max+1) is rejected with 400', async () => {
    const res = await request(app)
      .post('/slots/restock')
      .send({slotId: 'BVA6', itemName: 'Test', priceCents: 501, addStock: 1});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/500/);
  });
});

describe('BVA - coinCents valid denomination boundaries', () => {

  let sessionId;

  beforeEach(async () => {
    await request(app)
      .post('/slots/restock')
      .send({slotId: 'COIN1', itemName: 'CoinTest', priceCents: 200, addStock: 5, coinsToAdd: {25: 10, 100: 10, 5: 10}});

    const startRes = await request(app)
      .post('/transaction/start')
      .send({slotId: 'COIN1'});
    sessionId = startRes.body.sessionId;
  });

  test('BT-07: coinCents = 5 (smallest valid) is accepted', async () => {
    const res = await request(app)
      .post('/transaction/insert-coin')
      .send({sessionId, coinCents: 5});
    expect(res.status).toBe(200);
    expect(res.body.insertedCents).toBe(5);
  });

  test('BT-08: coinCents = 4 (below smallest valid) is rejected', async () => {
    const res = await request(app)
      .post('/transaction/insert-coin')
      .send({sessionId, coinCents: 4});
    expect(res.status).toBe(400);
    expect(res.body.outcome).toBe('refunded');
  });

  test('BT-09: coinCents = 200 (largest valid) is accepted', async () => {
    const res = await request(app)
      .post('/transaction/insert-coin')
      .send({sessionId, coinCents: 200});
    expect(res.status).toBe(200);
    expect(res.body.insertedCents).toBe(200);
  });

  test('BT-10: coinCents = 201 (above largest valid) is rejected', async () => {
    const res = await request(app)
      .post('/transaction/insert-coin')
      .send({sessionId, coinCents: 201});
    expect(res.status).toBe(400);
    expect(res.body.outcome).toBe('refunded');
  });
});
