const {
  startTransaction,
  insertCoin,
  confirmTransaction,
  getHistory,
} = require('../services/transactionService');

function start(req, res, next) {
  try {
    const {slotId} = req.body;
    if (!slotId) {
      return res.status(400).json({error: 'slotId is required.'});
    }
    const result = startTransaction(String(slotId));
    res.json(result);
  } catch (err) {
    if (err.outcome === 'out_of_stock') {
      return res.json({outcome: 'out_of_stock', message: err.message});
    }
    if (err.status === 404) {
      return res.status(404).json({error: err.message});
    }
    next(err);
  }
}

function addCoin(req, res, next) {
  try {
    const {sessionId, coinCents} = req.body;
    if (!sessionId) {
      return res.status(400).json({error: 'sessionId is required.'});
    }
    const result = insertCoin(sessionId, coinCents);
    res.json(result);
  } catch (err) {
    if (err.status === 400) return res.status(400).json({outcome: err.outcome, message: err.message});
    if (err.status === 404) return res.status(404).json({error: err.message});
    next(err);
  }
}

function confirm(req, res, next) {
  try {
    const {sessionId} = req.body;
    if (!sessionId) {
      return res.status(400).json({error: 'sessionId is required.'});
    }
    const result = confirmTransaction(sessionId);
    res.json(result);
  } catch (err) {
    if (err.status === 404) return res.status(404).json({error: err.message});
    next(err);
  }
}

function getTransactionHistory(req, res, next) {
  try {
    const {slotId} = req.query;
    const history = getHistory(slotId);
    res.json(history);
  } catch (err) {
    next(err);
  }
}

module.exports = {start, addCoin, confirm, getTransactionHistory};
