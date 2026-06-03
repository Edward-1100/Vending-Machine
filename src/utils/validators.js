const {VALID_DENOMINATIONS} = require('../constants/coins');

function validateCoinMiddleware(req, res, next) {
  const { coinCents } = req.body;
  const value = parseInt(coinCents, 10);

  if (!Number.isInteger(value) || !VALID_DENOMINATIONS.includes(value)) {
    return res.status(400).json({
      outcome: 'refunded',
      message: `Invalid denomination: ${coinCents}. Accepted values: ${VALID_DENOMINATIONS.join(', ')} cents.`,
    });
  }

  req.body.coinCents = value;
  next();
}

module.exports = {validateCoinMiddleware, VALID_DENOMINATIONS};
