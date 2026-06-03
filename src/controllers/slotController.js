const {getSlots, restock, getFloat} = require('../services/slotService');
const {VALID_DENOMINATIONS} = require('../constants/coins');

function listSlots(req, res, next) {
  try {
    const slots = getSlots();
    res.json(slots);
  } catch (err) {
    next(err);
  }
}

function getFloatStatus(req, res, next) {
  try {
    const float = getFloat();
    res.json(float);
  } catch (err) {
    next(err);
  }
}

function restockSlot(req, res, next) {
  try {
    const {slotId, itemName, priceCents, addStock = 0, coinsToAdd = {}} = req.body;

    if (!slotId || typeof slotId !== 'string') {
      return res.status(400).json({error: 'slotId is required and must be a string.'});
    }
    if (!itemName || typeof itemName !== 'string') {
      return res.status(400).json({error: 'itemName is required.'});
    }
    if (priceCents === undefined || priceCents === null) {
      return res.status(400).json({error: 'priceCents is required.'});
    }

    const priceInt = parseInt(priceCents, 10);
    const stockInt = parseInt(addStock, 10);

    if (isNaN(priceInt)) {
      return res.status(400).json({error: 'priceCents must be a number.'});
    }

    for (const denom of Object.keys(coinsToAdd)) {
      if (!VALID_DENOMINATIONS.includes(parseInt(denom, 10))) {
        return res.status(400).json({
          error: `Invalid coin denomination: ${denom}. Accepted: ${VALID_DENOMINATIONS.join(', ')}`
        });
      }
    }

    const result = restock({
      slotId,
      itemName,
      priceCents: priceInt,
      addStock: stockInt,
      coinsToAdd,
    });

    res.json(result);
  } catch (err) {
    if (err.status === 400) return res.status(400).json({error: err.message});
    next(err);
  }
}

module.exports = {listSlots, getFloatStatus, restockSlot};
