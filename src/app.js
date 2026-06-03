const express = require('express');
const path = require('path');
const {errorHandler} = require('./utils/errorHandler');
const {validateCoinMiddleware} = require('./utils/validators');
const slotCtrl = require('./controllers/slotController');
const txCtrl = require('./controllers/transactionController');

const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.get('/slots', slotCtrl.listSlots);
app.get('/slots/float', slotCtrl.getFloatStatus);
app.post('/slots/restock', slotCtrl.restockSlot);

app.post('/transaction/start', txCtrl.start);
app.post('/transaction/insert-coin', validateCoinMiddleware, txCtrl.addCoin);
app.post('/transaction/confirm', txCtrl.confirm);
app.get('/transaction/history', txCtrl.getTransactionHistory);

app.use((req, res) => {
  res.status(404).json({error: `Route ${req.method} ${req.path} not found.`});
});

app.use(errorHandler);

module.exports = app;
