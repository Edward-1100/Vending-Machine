const {VALID_DENOMINATIONS} = require('../constants/coins');

function makeChange(amountCents, floatMap) {
  if (amountCents === 0) {
    return {success: true, coinsUsed: {}};
  }

  const remaining = {...floatMap};
  const coinsUsed = {};
  let leftover = amountCents;

  const sortedDenoms = [...VALID_DENOMINATIONS].sort((a, b) => b - a);

  for (const denom of sortedDenoms) {
    if (leftover <= 0) break;

    const available = remaining[denom] || 0;
    const needed = Math.floor(leftover / denom);
    const use = Math.min(needed, available);

    if (use > 0) {
      coinsUsed[denom] = use;
      leftover -= use * denom;
    }
  }

  if (leftover !== 0) {
    return {success: false, coinsUsed: {}};
  }

  return {success: true, coinsUsed};
}

module.exports = {makeChange, VALID_DENOMINATIONS};
