'use strict';

const state = {
  sessionId: null,
  selectedSlot: null,
  insertedCents: 0,
  priceCents: 0,
};

const $ = id => document.getElementById(id);
const slotGrid = $('slot-grid');
const floatDisplay = $('float-display');
const dispLine1 = $('disp-line1');
const dispLine2 = $('disp-line2');
const dispBar = $('disp-bar');
const dispScreen = $('display-screen');
const logFeed = $('log-feed');
const trayItem = $('tray-item');
const btnConfirm = $('btn-confirm');
const btnCancel = $('btn-cancel');

window.addEventListener('DOMContentLoaded', async () => {
  await refreshSlots();
  await refreshFloat();
  setDisplay('SELECT AN ITEM', 'CHOOSE FROM THE GRID', '');

  document.querySelectorAll('.coin-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const cents = parseInt(btn.dataset.cents, 10);
      handleInsertCoin(cents, btn);
    });
  });

  btnConfirm.addEventListener('click', handleConfirm);
  btnCancel.addEventListener('click', handleCancel);

  $('btn-history').addEventListener('click', openHistory);
  $('btn-restock').addEventListener('click', () => {
    $('modal-restock').removeAttribute('hidden');
  });
  $('close-history').addEventListener('click', () => $('modal-history').setAttribute('hidden',''));
  $('close-restock').addEventListener('click', () => $('modal-restock').setAttribute('hidden',''));
  $('btn-do-restock').addEventListener('click', handleRestock);

  [$('modal-history'), $('modal-restock')].forEach(m => {
    m.addEventListener('click', e => {if (e.target === m) m.setAttribute('hidden','');});
  });
});

async function api(method, path, body) {
  const opts = {method, headers: {'Content-Type': 'application/json'}};
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const data = await res.json();
  return {ok: res.ok, status: res.status, data};
}


async function refreshSlots() {
  const {data} = await api('GET', '/slots');
  if (!Array.isArray(data)) return;

  slotGrid.innerHTML = '';
  const maxStock = Math.max(...data.map(s => s.stock), 1);

  data.forEach((slot, i) => {
    const card = document.createElement('div');
    card.className = 'slot-card' + (slot.stock === 0 ? ' out-of-stock' : '');
    card.dataset.slotId = slot.slotId;
    card.style.animationDelay = `${i * 35}ms`;

    const fillPct = Math.round((slot.stock / maxStock) * 100);
    card.innerHTML = `
      <div class="slot-id">${slot.slotId}</div>
      <div class="slot-name">${slot.itemName}</div>
      <div class="slot-price">${formatCents(slot.priceCents)}</div>
      <div class="slot-stock">x ${slot.stock}</div>
      <div class="slot-stock-bar">
        <div class="slot-stock-fill" style="width:${fillPct}%"></div>
      </div>
    `;

    if (slot.stock > 0) {
      card.addEventListener('click', () => handleSelectSlot(slot, card));
    }
    slotGrid.appendChild(card);
  });
}

async function refreshFloat() {
  const {data} = await api('GET', '/slots/float');
  if (typeof data !== 'object' || Array.isArray(data)) return;
  const parts = Object.entries(data)
    .sort(([a],[b]) => a - b)
    .map(([d,q]) => `${formatCents(parseInt(d))}:${q}`)
    .join('  ');
  floatDisplay.textContent = `FLOAT: ${parts}`;
}

async function handleSelectSlot(slot, card) {
  if (state.sessionId) {
    log('warn', `Finish current transaction first.`);
    return;
  }

  document.querySelectorAll('.slot-card.selected').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');

  const {ok, data} = await api('POST', '/transaction/start', {slotId: slot.slotId});

  if (!ok || data.outcome === 'out_of_stock') {
    log('error', `${slot.slotId} OUT OF STOCK`);
    setDisplay('OUT OF STOCK', slot.slotId + ' IS EMPTY', '', 'error');
    card.classList.remove('selected');
    await refreshSlots();
    return;
  }

  state.sessionId = data.sessionId;
  state.selectedSlot = data.slotId;
  state.priceCents = data.priceCents;
  state.insertedCents = 0;

  btnConfirm.disabled = false;
  btnCancel.disabled = false;

  setDisplay(`INSERT ${formatCents(data.priceCents)}`, `${data.itemName} SELECTED`, 0);
  log('info', `[START] ${data.slotId} - ${data.itemName} @ ${formatCents(data.priceCents)}`);
}

async function handleInsertCoin(cents, btn) {
  if (!state.sessionId) {
    log('warn', `Select an item first.`);
    setDisplay('SELECT AN ITEM', 'CHOOSE FROM THE GRID ->', '', 'error');
    dispScreen.classList.add('error-flash');
    setTimeout(() => dispScreen.classList.remove('error-flash'), 400);
    return;
  }

  btn.classList.add('dropped');
  setTimeout(() => btn.classList.remove('dropped'), 250);

  const {ok, data} = await api('POST', '/transaction/insert-coin', {
    sessionId: state.sessionId,
    coinCents: cents,
  });

  if (!ok) {
    log('error', `COIN REJECTED - ${formatCents(cents)} returned`);
    setDisplay('COIN REJECTED', `${formatCents(cents)} RETURNED`, state.insertedCents / state.priceCents * 100, 'error');
    dispScreen.classList.add('error-flash');
    setTimeout(() => dispScreen.classList.remove('error-flash'), 400);
    return;
  }

  state.insertedCents = data.insertedCents;
  const pct = Math.min(100, Math.round((data.insertedCents / state.priceCents) * 100));
  setDisplay(
    `INSERTED ${formatCents(data.insertedCents)}`,
    data.remaining > 0 ? `NEED ${formatCents(data.remaining)} MORE` : 'READY - PRESS CONFIRM',
    pct
  );
  log('info', `[COIN] +${formatCents(cents)} - total ${formatCents(data.insertedCents)}`);
  dispScreen.classList.add('flash');
  setTimeout(() => dispScreen.classList.remove('flash'), 300);
}

async function handleConfirm() {
  if (!state.sessionId) return;

  const {data} = await api('POST', '/transaction/confirm', {sessionId: state.sessionId});

  resetTransactionUI();
  await refreshSlots();
  await refreshFloat();

  switch (data.outcome) {
    case 'dispensed':
      setDisplay(`ENJOY YOUR ${data.itemName}!`, `CHANGE: ${formatCents(data.changeReturnedCents)}`, 100, 'success');
      showTray(data.itemName.toUpperCase());
      log('success', `[DISPENSED] ${data.itemName} - paid ${formatCents(data.paidCents)}, change ${formatCents(data.changeReturnedCents)}`);
      break;
    case 'insufficient_funds':
      setDisplay('INSUFFICIENT FUNDS', `NEED ${formatCents(data.priceCents - data.insertedCents)} MORE`, 0, 'error');
      log('error', `[INSUFF] Paid ${formatCents(data.insertedCents)}, need ${formatCents(data.priceCents)}`);
      break;
    case 'cannot_make_change':
      setDisplay('CANNOT MAKE CHANGE', `REFUNDED ${formatCents(data.refundedCents)}`, 0, 'warn');
      log('warn', `[NO CHANGE] Refunded ${formatCents(data.refundedCents)}`);
      break;
    case 'out_of_stock':
      setDisplay('OUT OF STOCK', 'ITEM JUST SOLD OUT', 0, 'error');
      log('error', `[OOS] Item sold out during transaction`);
      break;
  }
}

async function handleCancel() {
  if (!state.sessionId) return;
  log('warn', `[CANCEL] Session abandoned - coins refunded`);
  await api('POST', '/transaction/confirm', {sessionId: state.sessionId});
  resetTransactionUI();
  await refreshSlots();
  setDisplay('TRANSACTION CANCELLED', 'COINS REFUNDED', 0, 'warn');
}

async function openHistory() {
  const {data} = await api('GET', '/transaction/history');
  const body = $('history-body');

  if (!data.length) {
    body.innerHTML = '<p style="color:var(--text-dim);font-family:var(--font-mono);font-size:12px">No transactions yet.</p>';
  } else {
    const rows = data.map(tx => `
      <tr>
        <td>${tx.id}</td>
        <td>${tx.slotId}</td>
        <td>${formatCents(tx.paidCents)}</td>
        <td>${formatCents(tx.changeReturnedCents)}</td>
        <td class="outcome-${tx.outcome}">${tx.outcome}</td>
        <td>${tx.createdAt ? tx.createdAt.split('T')[1]?.split('.')[0] ?? tx.createdAt : ''}</td>
      </tr>
    `).join('');
    body.innerHTML = `
      <table class="history-table">
        <thead><tr>
          <th>#</th><th>SLOT</th><th>PAID</th><th>CHANGE</th><th>OUTCOME</th><th>TIME</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  $('modal-history').removeAttribute('hidden');
}

async function handleRestock() {
  const msg = $('restock-msg');
  const coinsToAdd = {};
  document.querySelectorAll('.float-input').forEach(inp => {
    const v = parseInt(inp.value, 10);
    if (v > 0) coinsToAdd[inp.dataset.denom] = v;
  });

  const {ok, data} = await api('POST', '/slots/restock', {
    slotId: $('rs-slotId').value.trim().toUpperCase(),
    itemName: $('rs-itemName').value.trim(),
    priceCents: parseInt($('rs-price').value, 10),
    addStock: parseInt($('rs-stock').value, 10) || 0,
    coinsToAdd,
  });

  if (ok) {
    msg.textContent = `OK ${data.slotId} restocked - stock now ${data.stock}`;
    msg.className = 'form-msg ok';
    await refreshSlots();
    await refreshFloat();
    log('success', `[RESTOCK] ${data.slotId} stock - ${data.stock}`);
    setTimeout(() => {$('modal-restock').setAttribute('hidden',''); msg.textContent='';}, 1400);
  } else {
    msg.textContent = `ERROR ${data.error || 'Unknown error'}`;
    msg.className = 'form-msg err';
  }
}

function setDisplay(line1, line2, barPct, type = '') {
  dispLine1.textContent = line1;
  dispLine1.className = 'display-line' + (type ? ` ${type}` : '');
  dispLine2.textContent = line2;
  dispBar.style.width = (barPct ?? 0) + '%';
}

function showTray(itemName) {
  trayItem.textContent = `★ ${itemName} ★`;
  trayItem.classList.add('visible');
  setTimeout(() => trayItem.classList.remove('visible'), 4000);
}

function resetTransactionUI() {
  state.sessionId = null;
  state.selectedSlot = null;
  state.insertedCents = 0;
  state.priceCents = 0;
  btnConfirm.disabled = true;
  btnCancel.disabled = true;
  document.querySelectorAll('.slot-card.selected').forEach(c => c.classList.remove('selected'));
}

function log(type, message) {
  const entry = document.createElement('div');
  const now = new Date().toTimeString().slice(0,8);
  entry.className = `log-entry log-${type}`;
  entry.innerHTML = `<span class="log-time">${now}</span>${message}`;
  logFeed.appendChild(entry);
  logFeed.scrollTop = logFeed.scrollHeight;

  while (logFeed.children.length > 80) logFeed.removeChild(logFeed.firstChild);
}

function formatCents(cents) {
  if (cents == null || isNaN(cents)) return '$0.00';
  if (cents < 100) return `${cents}¢`;
  return `$${(cents / 100).toFixed(2)}`;
}
