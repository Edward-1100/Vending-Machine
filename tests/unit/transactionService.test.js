process.env.DB_PATH = ':memory:';

const {
  startTransaction,
  insertCoin,
  confirmTransaction,
  _clearSessions,
} = require('../../src/services/transactionService');
const {restock} = require('../../src/services/slotService');

beforeEach(() => {
  _clearSessions();
  restock({slotId: 'T1', itemName: 'TestDrink', priceCents: 75, addStock: 5, coinsToAdd: {25: 10, 10: 10, 5: 10}});
});

describe('transactionService - startTransaction()', () => {

  test('UT-09: returns a sessionId and slot details for a valid slot', () => {
    const result = startTransaction('T1');
    expect(result.sessionId).toBeDefined();
    expect(result.slotId).toBe('T1');
    expect(result.priceCents).toBe(75);
    expect(result.insertedCents).toBe(0);
  });

  test('UT-10: throws 404 for a non-existent slot', () => {
    expect(() => startTransaction('ZZ')).toThrow('not found');
  });

  test('UT-11: throws out_of_stock when slot has zero stock', () => {
    restock({slotId: 'EMPTY', itemName: 'Gone', priceCents: 50, addStock: 0, coinsToAdd: {}});
    expect(() => startTransaction('EMPTY')).toThrow();
    try {startTransaction('EMPTY');} catch (err) {
      expect(err.outcome).toBe('out_of_stock');
    }
  });
});

describe('transactionService - insertCoin()', () => {

  test('UT-12: accepts valid denomination and increments insertedCents', () => {
    const {sessionId} = startTransaction('T1');
    const result = insertCoin(sessionId, 25);
    expect(result.insertedCents).toBe(25);
    expect(result.remaining).toBe(50);
  });

  test('UT-13: throws refunded error for invalid denomination', () => {
    const {sessionId} = startTransaction('T1');
    expect(() => insertCoin(sessionId, 7)).toThrow('Invalid denomination');
    try {insertCoin(sessionId, 7);} catch (err) {
      expect(err.outcome).toBe('refunded');
    }
  });

  test('UT-14: throws 404 for non-existent sessionId', () => {
    expect(() => insertCoin('fake-uuid', 25)).toThrow('No active session');
  });

  test('UT-15: remaining becomes 0 when exactly paid', () => {
    const {sessionId} = startTransaction('T1');
    insertCoin(sessionId, 25);
    insertCoin(sessionId, 25);
    const result = insertCoin(sessionId, 25);
    expect(result.insertedCents).toBe(75);
    expect(result.remaining).toBe(0);
  });
});

describe('transactionService - confirmTransaction()', () => {

  test('UT-16: insufficient_funds when underpaid', () => {
    const {sessionId} = startTransaction('T1');
    insertCoin(sessionId, 25);
    const result = confirmTransaction(sessionId);
    expect(result.outcome).toBe('insufficient_funds');
    expect(result.refundedCents).toBe(25);
  });

  test('UT-17: dispensed outcome when paid exactly', () => {
    const {sessionId} = startTransaction('T1');
    insertCoin(sessionId, 25);
    insertCoin(sessionId, 25);
    insertCoin(sessionId, 25);
    const result = confirmTransaction(sessionId);
    expect(result.outcome).toBe('dispensed');
    expect(result.changeReturnedCents).toBe(0);
  });

  test('UT-18: dispensed with correct change when overpaid', () => {
    const {sessionId} = startTransaction('T1');
    insertCoin(sessionId, 100);
    const result = confirmTransaction(sessionId);
    expect(result.outcome).toBe('dispensed');
    expect(result.changeReturnedCents).toBe(25);
  });

  test('UT-19: cannot_make_change when float lacks small coins', () => {
    const {makeChange} = require('../../src/services/changeService');
    const result = makeChange(125, {5: 0, 10: 0, 25: 0, 100: 0, 200: 5});
    expect(result.success).toBe(false);
  });

  test('UT-20: session is consumed after confirm (cannot confirm twice)', () => {
    const {sessionId} = startTransaction('T1');
    insertCoin(sessionId, 100);
    confirmTransaction(sessionId);
    expect(() => confirmTransaction(sessionId)).toThrow('No active session');
  });
});
