const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`[server] Vending Machine API running on http://localhost:${PORT}`);
  console.log('[server] Run "npm run seed" first if starting fresh.');
});
