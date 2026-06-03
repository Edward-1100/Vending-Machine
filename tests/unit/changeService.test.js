const {makeChange, VALID_DENOMINATIONS} = require('../../src/services/changeService');

describe('changeService - makeChange()', () => {

  test('UT-01: returns success with correct coins when change is possible', () => {
    const float = {5: 0, 10: 0, 25: 1, 100: 0, 200: 0};
    const result = makeChange(25, float);
    expect(result.success).toBe(true);
    expect(result.coinsUsed).toEqual({25: 1});
  });

  test('UT-02: returns failure when float is empty', () => {
    const result = makeChange(5, {});
    expect(result.success).toBe(false);
    expect(result.coinsUsed).toEqual({});
  });

  test('UT-03: zero change needed returns success with empty coinsUsed', () => {
    const result = makeChange(0, {});
    expect(result.success).toBe(true);
    expect(result.coinsUsed).toEqual({});
  });

  test('UT-04: greedy algorithm uses the largest denomination first', () => {
    const float = {5: 10, 10: 10, 25: 10, 100: 10, 200: 10};
    const result = makeChange(30, float);
    expect(result.success).toBe(true);
    expect(result.coinsUsed[25]).toBe(1);
    expect(result.coinsUsed[5]).toBe(1);
    expect(result.coinsUsed[10]).toBeUndefined();
  });

  test('UT-05: does not mutate the input float map', () => {
    const float = {25: 5};
    makeChange(25, float);
    expect(float[25]).toBe(5);
  });

  test('UT-06: returns failure when float cannot make exact change', () => {
    const float = {5: 0, 10: 5, 25: 0, 100: 0, 200: 0};
    const result = makeChange(5, float);
    expect(result.success).toBe(false);
  });

  test('UT-07: VALID_DENOMINATIONS exports exactly [5, 10, 25, 100, 200]', () => {
    expect(VALID_DENOMINATIONS.sort((a,b)=>a-b)).toEqual([5, 10, 25, 100, 200]);
  });

  test('UT-08: handles large change amounts with mixed float', () => {
    const float = {5: 2, 10: 2, 25: 2, 100: 2, 200: 2};
    const result = makeChange(175, float);
    expect(result.success).toBe(true);
    const total = Object.entries(result.coinsUsed)
      .reduce((sum, [d, q]) => sum + parseInt(d) * q, 0);
    expect(total).toBe(175);
  });
});
