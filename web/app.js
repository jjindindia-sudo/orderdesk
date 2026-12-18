(() => {
"use strict";
/* ---------- icons ---------- */
const I = {
  dash:'<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
  orders:'<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
  clients:'<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-6"/>',
  reports:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  activity:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="M18 6 6 18M6 6l12 12"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  truck:'<path d="M1 4h14v12H1zM15 9h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  edit:'<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  dl:'<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const inr = (n, d = 0) => '₹' + Number(n || 0).toLocaleString('en-IN', {minimumFractionDigits:d, maximumFractionDigits:d});
const inrC = n => { const a = Math.abs(n); if (a >= 1e7) return '₹' + (n/1e7).toFixed(2) + ' Cr'; if (a >= 1e5) return '₹' + (n/1e5).toFixed(2) + ' L'; return inr(n); };
const qf = n => Number(n || 0).toLocaleString('en-IN', {maximumFractionDigits:3});
const pad = (n, w = 2) => String(n).padStart(w, '0');
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate()); };
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fdate = s => { if (!s) return '—'; const [y,m,d] = String(s).slice(0,10).split('-'); return `${+d} ${MON[+m-1]} ${y}`; };
const fyOf = s => { const [y,m] = String(s).split('-').map(Number); const a = m >= 4 ? y : y - 1; return pad(a % 100) + '-' + pad((a + 1) % 100); };
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = o => JSON.parse(JSON.stringify(o));
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

/* ---------- state ---------- */
const S = {
  clients: [], orders: [], activity: [],
  settings: { company: 'J.J. Industries', prefix: 'JJ/SO/', defaultTax: 18, defaultUnit: 'Nos' },
  route: 'dashboard', q: '', status: 'active', party: 'all', report: 'party',
  loaded: { clients:false, orders:false }, mode: 'loading', canWrite: true,
  openOrder: null, calc: new Map(), user: null
};
let db = null, downloads = null, signOut = null;

/* ---------- calculations ---------- */
function dispMap(o) {
  const m = {};
  (o.dispatches || []).forEach(d => (d.lines || []).forEach(l => { m[l.itemId] = (m[l.itemId] || 0) + num(l.qty); }));
  return m;
}
function lineCalc(it, disp = 0) {
  const qty = num(it.qty), rate = num(it.rate), dp = num(it.disc), tp = num(it.tax);
  const gross = qty * rate, discAmt = gross * dp / 100, taxable = gross - discAmt, tax = taxable * tp / 100;
  const unitNet = rate * (1 - dp / 100) * (1 + tp / 100);
  const d = Math.min(disp, qty), pendQty = Math.max(0, qty - disp);
  return { gross, discAmt, taxable, tax, total: taxable + tax, unitNet, disp, pendQty, pendVal: pendQty * unitNet, dispVal: d * unitNet };
}
function calc(o) {
  const m = dispMap(o);
  const c = { gross:0, disc:0, taxable:0, tax:0, total:0, pend:0, dispVal:0, qty:0, dispQty:0, lines:[], lastDispatch:null };
  (o.items || []).forEach(it => {
    const l = lineCalc(it, m[it.id] || 0); c.lines.push(l);
    c.gross += l.gross; c.disc += l.discAmt; c.taxable += l.taxable; c.tax += l.tax; c.total += l.total;
    c.pend += l.pendVal; c.dispVal += l.dispVal; c.qty += num(it.qty); c.dispQty += Math.min(l.disp, num(it.qty));
  });
  (o.dispatches || []).forEach(d => { if (!c.lastDispatch || d.date > c.lastDispatch) c.lastDispatch = d.date; });
  let st = 'open';
  if (o.cancelled) st = 'cancelled';
  else if (c.qty > 0 && c.dispQty >= c.qty - 1e-9) st = 'done';
  else if (c.dispQty > 0) st = 'part';
  c.status = st;
  if (st === 'cancelled') c.pend = 0;
  c.live = st === 'open' || st === 'part';
  c.overdue = c.live && !!o.deliveryDate && o.deliveryDate < todayStr();
  c.progress = c.qty ? c.dispQty / c.qty : 0;
  return c;
}
const C = o => { let c = S.calc.get(o.id); if (!c) { c = calc(o); S.calc.set(o.id, c); } return c; };
const STATUS = { open:'Open', part:'Part dispatched', done:'Dispatched', cancelled:'Cancelled' };
const chip = (o) => { const c = C(o); return `<span class="chip ${c.status}">${STATUS[c.status]}</span>${c.overdue ? ' <span class="chip late">Overdue</span>' : ''}`; };
const sortOrders = arr => arr.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || String(b.no).localeCompare(String(a.no), undefined, {numeric:true}));

function nextOrderNo(date) {
  const base = (S.settings.prefix || 'SO/') + fyOf(date || todayStr()) + '/';
  let max = 0;
  S.orders.forEach(o => { if (String(o.no || '').startsWith(base)) { const n = parseInt(String(o.no).slice(base.length), 10); if (n > max) max = n; } });
  return base + pad(max + 1, 3);
}

/* ---------- storage ---------- */
function applyLocal(coll, id, body) {
  const arr = S[coll]; if (!arr) return;
  const i = arr.findIndex(x => x.id === id);
  if (body === null) { if (i >= 0) arr.splice(i, 1); }
  else if (coll === 'activity') { if (i < 0) arr.unshift({ id, ...body }); }
  else { const rec = { id, ...body }; if (i >= 0) arr[i] = rec; else arr.push(rec); }
  dataChanged();
}
async function put(coll, id, body) {
  try { await db.collection(coll).doc(id).set(body); applyLocal(coll, id, body); }
  catch (e) { handleWriteError(e); throw e; }
}
async function del(coll, id) {
  try { await db.collection(coll).doc(id).delete(); applyLocal(coll, id, null); }
  catch (e) { handleWriteError(e); throw e; }
}
async function putSettings(body) {
  try { await db.doc('config/settings').set({ ...S.settings, ...body }); }
  catch (e) { handleWriteError(e); throw e; }
}
async function log(text, orderId) {
  const body = { at: new Date().toISOString(), text, orderId: orderId || null, by: S.user || null };
  try { await put('activity', uid('a'), body); } catch (_) {}
}
function handleWriteError(e) {
  const code = e && e.code;
  if (code === 'invalid_argument' && S.canWrite) { S.canWrite = false; toast('You have view-only access to this order book.', true); renderAll(); }
  else if (code === '23505') toast('That order number or record already exists. Refresh and try again.', true);
  else toast('Could not save. Check your connection and try again.', true);
}

function dataChanged() { S.calc = new Map(); renderAll(); }

/* ---------- toasts & confirm ---------- */
function toast(msg, bad) {
  const el = document.createElement('div'); el.textContent = msg; if (bad) el.className = 'bad';
  document.getElementById('toast').appendChild(el); setTimeout(() => el.remove(), 3200);
}
let confirmResolve = null;
function confirmBox(title, body, okLabel = 'Delete', danger = true) {
  return new Promise(res => {
    confirmResolve = res;
    pushLayer(`<div class="scrim center" data-scrim="confirm"><div class="modal narrow" role="dialog" aria-modal="true" aria-labelledby="cfT">
      <div class="modal-h"><h2 id="cfT">${esc(title)}</h2></div>
      <div class="modal-b"><p style="margin:0">${esc(body)}</p></div>
      <div class="modal-f"><button class="btn" data-act="cf-no">Keep it</button><button class="btn ${danger ? 'danger' : 'primary'}" data-act="cf-yes" id="cfYes">${esc(okLabel)}</button></div>
    </div></div>`, 'confirm');
    setTimeout(() => document.getElementById('cfYes')?.focus(), 30);
  });
}

/* ---------- overlay stack ---------- */
const layers = [];
function pushLayer(html, key) { layers.push({ key, html }); paintLayers(); }
function popLayer(key) { const i = key ? layers.map(l => l.key).lastIndexOf(key) : layers.length - 1; if (i >= 0) layers.splice(i, 1); paintLayers(); }
function setLayer(key, html) { const l = layers.find(x => x.key === key); if (l) { l.html = html; paintLayers(); } }
function paintLayers() { document.getElementById('layer').innerHTML = layers.map(l => l.html).join(''); document.body.style.overflow = layers.length ? 'hidden' : ''; }

/* ---------- routing ---------- */
const ROUTES = [
  ['dashboard','Dashboard','dash'], ['orders','Sales Orders','orders'], ['clients','Parties','clients'],
  ['reports','Reports','reports'], ['activity','Activity','activity'], ['settings','Settings','settings']
];
function go(r) { if (!ROUTES.some(x => x[0] === r)) r = 'dashboard'; S.route = r; try { history.replaceState(null, '', '#' + r); } catch (_) {} try { localStorage.setItem('od-route', r); } catch (_) {} renderAll(); window.scrollTo(0, 0); }

/* ---------- render: chrome ---------- */
function renderNav() {
  const live = S.orders.filter(o => C(o).live).length;
  document.getElementById('nav').innerHTML = ROUTES.map(([k, label, icon]) =>
    `<a href="#${k}" data-route="${k}" ${S.route === k ? 'aria-current="page"' : ''}>${ic(icon)}<span>${label}</span>${k === 'orders' && live ? `<span class="count">${live}</span>` : ''}</a>`).join('');
  document.getElementById('coName').textContent = S.settings.company || 'J.J. Industries';
  const foot = S.mode === 'loading' ? '<span>Connecting…</span>'
    : `<span><span class="dot"></span>Synced across devices</span>${S.canWrite ? '' : '<span>View-only access</span>'}`;
  document.getElementById('sideFoot').innerHTML = foot + `<span>${S.orders.length} orders · ${S.clients.length} parties</span>`
    + (S.user ? `<span class="who" title="${esc(S.user)}">${esc(S.user)}</span><button class="linkbtn" data-act="sign-out" style="font-size:.78rem">Sign out</button>` : '');
}
function renderAll() {
  renderNav();
  const v = document.getElementById('view');
  const fn = { dashboard: vDash, orders: vOrders, clients: vClients, reports: vReports, activity: vActivity, settings: vSettings }[S.route];
  const keep = document.activeElement && document.activeElement.id;
  const caret = document.activeElement && document.activeElement.selectionStart;
  v.innerHTML = fn();
  if (keep && !layers.length) { const el = document.getElementById(keep); if (el && v.contains(el)) { el.focus(); try { if (caret != null) el.setSelectionRange(caret, caret); } catch (_) {} } }
  if (S.openOrder) refreshDrawer();
}

const ready = () => S.loaded.clients && S.loaded.orders;
const loadingBlock = `<div class="panel"><div class="empty">Loading your order book…</div></div>`;
const newBtn = () => S.canWrite ? `<button class="btn primary" data-act="new-order">${ic('plus')}New Sales Order</button>` : '';

/* ---------- Dashboard ---------- */
function vDash() {
  const head = `<div class="pagehead"><div><div class="eyebrow">${esc(S.settings.company)}</div><h1>Order book</h1><div class="sub">${fdate(todayStr())} · FY ${fyOf(todayStr())}</div></div><div class="actions">${S.canWrite ? `<button class="btn" data-act="new-client">${ic('plus')}Add Party</button>` : ''}${newBtn()}</div></div>`;
  if (!ready()) return head + loadingBlock;
  const valid = S.orders.filter(o => !o.cancelled);
  const live = S.orders.filter(o => C(o).live);
  const late = live.filter(o => C(o).overdue);
  const book = valid.reduce((s, o) => s + C(o).total, 0);
  const pend = live.reduce((s, o) => s + C(o).pend, 0);
  const disp = valid.reduce((s, o) => s + C(o).dispVal, 0);
  const lateVal = late.reduce((s, o) => s + C(o).pend, 0);
  const kpis = `<div class="kpis">
    <div class="kpi lead"><span class="eyebrow">Pending to dispatch</span><span class="v">${inrC(pend)}</span><span class="s">${live.length} open order${live.length === 1 ? '' : 's'} · incl. GST</span></div>
    <div class="kpi"><span class="eyebrow">Order book</span><span class="v">${inrC(book)}</span><span class="s">${valid.length} orders booked</span></div>
    <div class="kpi"><span class="eyebrow">Dispatched</span><span class="v">${inrC(disp)}</span><span class="s">${book ? Math.round(disp / book * 100) : 0}% of order book</span></div>
    <div class="kpi ${late.length ? 'hot' : ''}"><span class="eyebrow">Past delivery date</span><span class="v">${late.length}</span><span class="s">${late.length ? inrC(lateVal) + ' still to go' : 'Nothing overdue'}</span></div>
  </div>`;

  if (!S.orders.length) return head + kpis + `<div class="panel"><div class="empty"><b>No sales orders yet</b><span>Book your first customer PO to start tracking pending value and dispatches.</span>${newBtn()}</div></div>`;

  const byParty = pendingByParty().slice(0, 7);
  const top = byParty[0]?.pend || 1;
  const bars = byParty.length ? `<div class="bars">${byParty.map(p => `<div class="bar-row"><span class="n" title="${esc(p.name)}">${esc(p.name)}</span><span class="num">${inrC(p.pend)}</span><div class="track"><i style="width:${Math.max(2, p.pend / top * 100)}%"></i></div></div>`).join('')}</div>`
    : `<div class="empty" style="padding:20px">Everything booked has been dispatched.</div>`;

  const due = live.slice().sort((a, b) => (a.deliveryDate || '9999').localeCompare(b.deliveryDate || '9999')).slice(0, 7);
  const dueList = due.length ? `<div class="list">${due.map(o => { const c = C(o); const dd = o.deliveryDate ? daysBetween(todayStr(), o.deliveryDate) : null;
    const when = dd == null ? 'No delivery date' : dd < 0 ? `${-dd} day${dd === -1 ? '' : 's'} late` : dd === 0 ? 'Due today' : `Due in ${dd} day${dd === 1 ? '' : 's'}`;
    return `<div class="li" data-open="${esc(o.id)}" tabindex="0" role="button"><span class="t">${esc(o.party)}</span><span class="num">${inrC(c.pend)}</span><span class="m"><span class="mono">${esc(o.no)}</span> · ${Math.round(c.progress * 100)}% dispatched</span><span class="m" style="text-align:right;${c.overdue ? 'color:var(--bad);font-weight:600' : ''}">${when}</span></div>`; }).join('')}</div>`
    : `<div class="empty" style="padding:20px">No open orders.</div>`;

  const acts = S.activity.slice(0, 6);
  const actHtml = acts.length ? acts.map(a => `<div class="act"><time>${a.at ? new Date(a.at).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit', hour12:false}) : ''}</time><span>${esc(a.text)} <span class="sm-note">· ${fdate(a.at)}${a.by ? ' · ' + esc(a.by) : ''}</span></span></div>`).join('') : '<div class="sm-note">Changes you make will show up here.</div>';

  return head + kpis + `<div class="grid2">
    <section class="panel"><div class="panel-h"><h2>Pending value by party</h2><button class="btn ghost sm" data-route-btn="reports">Full report</button></div><div class="panel-b">${bars}</div></section>
    <section class="panel"><div class="panel-h"><h2>Due for dispatch</h2><button class="btn ghost sm" data-route-btn="orders">All orders</button></div><div class="panel-b">${dueList}</div></section>
  </div>
  <section class="panel"><div class="panel-h"><h2>Recent activity</h2><button class="btn ghost sm" data-route-btn="activity">View all</button></div><div class="panel-b" style="padding-top:4px">${actHtml}</div></section>`;
}
function pendingByParty() {
  const m = new Map();
  S.orders.forEach(o => { const c = C(o); if (!c.live) return; const k = o.clientId || o.party; const r = m.get(k) || { id: o.clientId, name: o.party, pend: 0, orders: 0, late: 0, oldest: null }; r.pend += c.pend; r.orders++; if (c.overdue) r.late++; if (!r.oldest || o.date < r.oldest) r.oldest = o.date; m.set(k, r); });
  return [...m.values()].sort((a, b) => b.pend - a.pend);
}

/* ---------- Orders ---------- */
function filteredOrders() {
  const q = S.q.trim().toLowerCase();
  return sortOrders(S.orders).filter(o => {
    const c = C(o);
    if (S.status === 'active' && !c.live) return false;
    if (S.status === 'overdue' && !c.overdue) return false;
    if (['open','part','done','cancelled'].includes(S.status) && c.status !== S.status) return false;
    if (S.party !== 'all' && (o.clientId || o.party) !== S.party) return false;
    if (q) { const hay = [o.no, o.party, o.poNo, o.remarks, ...(o.items || []).map(i => i.desc)].join(' ').toLowerCase(); if (!hay.includes(q)) return false; }
    return true;
  });
}
function partyOptions(sel) {
  const names = new Map(); S.orders.forEach(o => names.set(o.clientId || o.party, o.party));
  return `<option value="all">All parties</option>` + [...names.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([k, n]) => `<option value="${esc(k)}" ${sel === k ? 'selected' : ''}>${esc(n)}</option>`).join('');
}
function vOrders() {
  const head = `<div class="pagehead"><div><h1>Sales Orders</h1><div class="sub">Multi-line orders with discount and GST per line. Dispatch in parts against each line.</div></div><div class="actions">${newBtn()}</div></div>`;
  if (!ready()) return head + loadingBlock;
  const st = [['active','Open + part dispatched'],['all','All statuses'],['open','Open'],['part','Part dispatched'],['overdue','Overdue'],['done','Dispatched'],['cancelled','Cancelled']];
  const tools = `<div class="toolbar"><div class="search">${ic('search')}<input class="input" id="oq" type="search" placeholder="Search order no., party, PO or item" value="${esc(S.q)}" aria-label="Search orders"></div>
    <select class="input" id="ost" aria-label="Status">${st.map(([k, l]) => `<option value="${k}" ${S.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select class="input" id="opt" aria-label="Party">${partyOptions(S.party)}</select></div>`;
  const rows = filteredOrders();
  let body;
  if (!S.orders.length) body = `<div class="empty"><b>No sales orders yet</b><span>Create one from a customer PO. You can add as many line items as the PO has.</span>${newBtn()}</div>`;
  else if (!rows.length) body = `<div class="empty"><b>No orders match</b><span>Try another status or clear the search.</span><button class="btn" data-act="clear-filters">Clear filters</button></div>`;
  else {
    const t = rows.reduce((a, o) => { const c = C(o); a.gross += c.gross; a.disc += c.disc; a.tax += c.tax; a.total += c.total; a.pend += c.pend; return a; }, { gross:0, disc:0, tax:0, total:0, pend:0 });
    body = `<div class="tablewrap"><table><thead><tr><th>Order no.</th><th>Date</th><th>Party</th><th>Customer PO</th><th class="r">Items</th><th class="r">Subtotal</th><th class="r">Discount</th><th class="r">GST</th><th class="r">Total</th><th class="r">Pending</th><th>Status</th><th>Delivery</th></tr></thead><tbody>
    ${rows.map(o => { const c = C(o); return `<tr class="click" data-open="${esc(o.id)}" tabindex="0"><td><span class="ordno">${esc(o.no)}</span></td><td class="num">${fdate(o.date)}</td><td class="party">${esc(o.party)}</td><td>${esc(o.poNo || '—')}</td><td class="r">${(o.items || []).length}</td><td class="r">${inr(c.gross)}</td><td class="r">${c.disc ? '−' + inr(c.disc) : '—'}</td><td class="r">${inr(c.tax)}</td><td class="r"><b>${inr(c.total)}</b></td><td class="r">${c.live ? inr(c.pend) : '—'}<div class="prog" title="${Math.round(c.progress * 100)}% dispatched"><i style="width:${c.progress * 100}%"></i></div></td><td>${chip(o)}</td><td class="num" ${c.overdue ? 'style="color:var(--bad)"' : ''}>${fdate(o.deliveryDate)}</td></tr>`; }).join('')}
    </tbody><tfoot><tr><td colspan="5">${rows.length} order${rows.length === 1 ? '' : 's'}</td><td class="r">${inr(t.gross)}</td><td class="r">${t.disc ? '−' + inr(t.disc) : '—'}</td><td class="r">${inr(t.tax)}</td><td class="r">${inr(t.total)}</td><td class="r">${inr(t.pend)}</td><td colspan="2"></td></tr></tfoot></table></div>`;
  }
  return head + `<section class="panel"><div class="panel-h" style="border-bottom:0">${tools}</div>${body}</section>`;
}

/* ---------- Order drawer ---------- */
function openOrder(id) { S.openOrder = id; if (!layers.some(l => l.key === 'order')) pushLayer('', 'order'); refreshDrawer(); }
function closeOrder() { S.openOrder = null; popLayer('order'); }
function refreshDrawer() {
  const o = S.orders.find(x => x.id === S.openOrder);
  if (!o) { closeOrder(); return; }
  const c = C(o), w = S.canWrite;
  const lines = (o.items || []).map((it, i) => { const l = c.lines[i]; return `<tr><td>${i + 1}</td><td style="min-width:200px">${esc(it.desc)}</td><td class="r">${qf(it.qty)} ${esc(it.unit || '')}</td><td class="r">${qf(l.disp)}</td><td class="r" ${l.pendQty > 0 && !o.cancelled ? 'style="color:var(--warn);font-weight:600"' : ''}>${qf(l.pendQty)}</td><td class="r">${inr(it.rate, 2)}</td><td class="r">${num(it.disc) ? qf(it.disc) + '%' : '—'}</td><td class="r">${qf(it.tax)}%</td><td class="r">${inr(l.total, 2)}</td></tr>`; }).join('');
  const hist = (o.dispatches || []).slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(d => {
    const val = (d.lines || []).reduce((s, l) => { const it = (o.items || []).find(x => x.id === l.itemId); return s + (it ? num(l.qty) * lineCalc(it).unitNet : 0); }, 0);
    const desc = (d.lines || []).map(l => { const it = (o.items || []).find(x => x.id === l.itemId); return it ? `${qf(l.qty)} × ${esc(it.desc)}` : ''; }).filter(Boolean).join('; ');
    return `<div class="h"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><b>${fdate(d.date)}${d.ref ? ` · <span class="mono">${esc(d.ref)}</span>` : ''}</b><span class="num">${inr(val)}</span></div><div class="sm-note">${desc}${d.note ? ' — ' + esc(d.note) : ''}</div>${w ? `<div style="margin-top:6px"><button class="btn ghost sm" data-act="undo-dispatch" data-id="${esc(d.id)}">Remove this dispatch</button></div>` : ''}</div>`;
  }).join('');
  const html = `<div class="scrim" data-scrim="order"><div class="drawer" role="dialog" aria-modal="true" aria-labelledby="odT">
    <div class="drawer-h"><div style="flex:1;min-width:0"><div class="eyebrow">Sales order</div><h2 id="odT" class="mono" style="font-family:var(--f-mono);font-size:1.15rem">${esc(o.no)}</h2></div>
      <div>${chip(o)}</div><button class="xbtn" data-act="close-order" aria-label="Close">${ic('x')}</button></div>
    <div class="drawer-b">
      ${w ? `<div class="actions">${c.live ? `<button class="btn primary" data-act="dispatch">${ic('truck')}Record dispatch</button>` : ''}<button class="btn" data-act="edit-order">${ic('edit')}Edit</button>${o.cancelled ? `<button class="btn" data-act="reopen">Reopen order</button>` : c.status !== 'done' ? `<button class="btn" data-act="cancel-order">Cancel order</button>` : ''}<button class="btn ghost danger" data-act="delete-order">${ic('trash')}Delete</button></div>` : ''}
      <section class="panel"><div class="panel-b"><div class="meta">
        <div><span class="k">Party</span><span class="party">${esc(o.party)}</span></div>
        <div><span class="k">Order date</span><span class="num">${fdate(o.date)}</span></div>
        <div><span class="k">Customer PO</span><span>${esc(o.poNo || '—')}${o.poDate ? ` <span class="sm-note">dt. ${fdate(o.poDate)}</span>` : ''}</span></div>
        <div><span class="k">Delivery by</span><span class="num" ${c.overdue ? 'style="color:var(--bad);font-weight:600"' : ''}>${fdate(o.deliveryDate)}</span></div>
        <div><span class="k">Dispatched</span><span class="num">${Math.round(c.progress * 100)}%</span><div class="prog"><i style="width:${c.progress * 100}%"></i></div></div>
        <div><span class="k">Pending value</span><span class="num"><b>${inr(c.pend)}</b></span></div>
      </div>${o.remarks ? `<p style="margin:14px 0 0" class="sm-note">${esc(o.remarks)}</p>` : ''}</div></section>
      <section class="panel"><div class="panel-h"><h2>Line items</h2></div><div class="tablewrap"><table><thead><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Dispatched</th><th class="r">Pending</th><th class="r">Rate</th><th class="r">Disc</th><th class="r">GST</th><th class="r">Amount</th></tr></thead><tbody>${lines}</tbody></table></div>
        <div class="panel-b"><div class="totals"><span>Subtotal</span><span>${inr(c.gross, 2)}</span><span>Discount</span><span>${c.disc ? '−' + inr(c.disc, 2) : '—'}</span><span>Taxable value</span><span>${inr(c.taxable, 2)}</span><span>GST</span><span>${inr(c.tax, 2)}</span><span class="grand">Order total</span><span class="grand">${inr(c.total, 2)}</span></div></div></section>
      <section class="panel"><div class="panel-h"><h2>Dispatch history</h2><span class="sm-note">${(o.dispatches || []).length} dispatch${(o.dispatches || []).length === 1 ? '' : 'es'}</span></div><div class="panel-b">${hist ? `<div class="histo">${hist}</div>` : '<div class="sm-note">Nothing dispatched yet.</div>'}</div></section>
      <p class="sm-note" style="margin:0">Created ${fdate(o.createdAt)}${o.updatedAt ? ` · last changed ${fdate(o.updatedAt)}` : ''}</p>
    </div></div></div>`;
  setLayer('order', html);
}

/* ---------- Order form ---------- */
let draft = null;
const blankItem = () => ({ id: uid('i'), desc: '', qty: '', unit: S.settings.defaultUnit || 'Nos', rate: '', disc: '', tax: S.settings.defaultTax ?? 18 });
function openOrderForm(id) {
  const o = id ? S.orders.find(x => x.id === id) : null;
  draft = o ? clone({ ...o, items: o.items || [], dispatches: o.dispatches || [] }) : { id: null, no: nextOrderNo(todayStr()), date: todayStr(), party: '', clientId: null, poNo: '', poDate: '', deliveryDate: '', remarks: '', items: [blankItem()], dispatches: [] };
  draft._err = '';
  draft._autoNo = !o;
  pushLayer('', 'form'); paintForm();
  setTimeout(() => document.getElementById(o ? 'fDesc0' : 'fParty')?.focus(), 40);
}
function paintForm() {
  const d = draft, m = dispMap(d);
  const rows = d.items.map((it, i) => { const l = lineCalc(it); const dsp = m[it.id] || 0;
    return `<tr><td class="sm-note">${i + 1}</td>
    <td style="min-width:220px"><input class="input" id="fDesc${i}" data-it="${i}" data-k="desc" value="${esc(it.desc)}" placeholder="e.g. PCC panel, 1600A ACB incomer" aria-label="Description, line ${i + 1}"></td>
    <td style="width:90px"><input class="input" type="number" min="0" step="any" id="fQty${i}" data-it="${i}" data-k="qty" value="${esc(it.qty)}" aria-label="Quantity">${dsp ? `<div class="sm-note">${qf(dsp)} sent</div>` : ''}</td>
    <td style="width:80px"><input class="input" id="fUnit${i}" data-it="${i}" data-k="unit" value="${esc(it.unit)}" list="units" aria-label="Unit"></td>
    <td style="width:120px"><input class="input" type="number" min="0" step="any" id="fRate${i}" data-it="${i}" data-k="rate" value="${esc(it.rate)}" aria-label="Rate"></td>
    <td style="width:76px"><input class="input" type="number" min="0" max="100" step="any" id="fDisc${i}" data-it="${i}" data-k="disc" value="${esc(it.disc)}" placeholder="0" aria-label="Discount percent"></td>
    <td style="width:76px"><input class="input" type="number" min="0" max="100" step="any" id="fTax${i}" data-it="${i}" data-k="tax" value="${esc(it.tax)}" aria-label="GST percent"></td>
    <td class="r num" id="fAmt${i}" style="padding-top:12px">${inr(l.total, 2)}</td>
    <td><div class="rowacts"><button type="button" class="xbtn" data-act="dup-item" data-i="${i}" aria-label="Copy line ${i + 1}" title="Copy this line">${ic('copy')}</button><button type="button" class="xbtn" data-act="ins-item" data-i="${i}" aria-label="Insert a blank line after line ${i + 1}" title="Insert a line below">${ic('plus')}</button><button type="button" class="xbtn" data-act="rm-item" data-i="${i}" aria-label="Remove line ${i + 1}" title="Remove line" ${dsp ? 'disabled title="Already dispatched"' : ''}>${ic('x')}</button></div></td></tr>`; }).join('');
  const html = `<div class="scrim center" data-scrim="form"><form class="modal" id="orderForm" role="dialog" aria-modal="true" aria-labelledby="fT" novalidate>
    <div class="modal-h"><h2 id="fT">${d.id ? 'Edit sales order' : 'New sales order'}</h2><button type="button" class="xbtn" data-act="close-form" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b">
      <div class="fgrid">
        <div class="field span2"><label for="fParty">Party *</label><input class="input" id="fParty" data-dk="party" list="partyList" value="${esc(d.party)}" placeholder="Start typing a customer name" autocomplete="off"></div>
        <div class="field"><label for="fNo">Order no.</label><input class="input mono" id="fNo" data-dk="no" value="${esc(d.no)}"></div>
        <div class="field"><label for="fDate">Order date</label><input class="input" type="date" id="fDate" data-dk="date" value="${esc(d.date)}"></div>
        <div class="field"><label for="fPo">Customer PO no.</label><input class="input" id="fPo" data-dk="poNo" value="${esc(d.poNo)}"></div>
        <div class="field"><label for="fPoD">PO date</label><input class="input" type="date" id="fPoD" data-dk="poDate" value="${esc(d.poDate)}"></div>
        <div class="field"><label for="fDel">Delivery by</label><input class="input" type="date" id="fDel" data-dk="deliveryDate" value="${esc(d.deliveryDate)}"></div>
        <div class="field"><label for="fRem">Remarks</label><input class="input" id="fRem" data-dk="remarks" value="${esc(d.remarks)}" placeholder="Make, inspection, terms"></div>
      </div>
      <datalist id="partyList">${S.clients.slice().sort((a, b) => a.name.localeCompare(b.name)).map(cl => `<option value="${esc(cl.name)}"></option>`).join('')}</datalist>
      <datalist id="units"><option value="Nos"></option><option value="Set"></option><option value="Lot"></option><option value="Mtr"></option><option value="RM"></option><option value="Kg"></option></datalist>
      <div class="tablewrap"><table class="itemtable"><thead><tr><th>#</th><th>Description</th><th class="r">Qty</th><th>Unit</th><th class="r">Rate (₹)</th><th class="r">Disc %</th><th class="r">GST %</th><th class="r">Amount</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
      <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start">
        <div class="addbar">
          <button type="button" class="btn" data-act="add-item">${ic('plus')}Add line</button>
          <span class="addn"><button type="button" class="btn" data-act="add-n">Add</button><input class="input" type="number" min="1" max="500" step="1" inputmode="numeric" id="fAddN" value="${esc(d._addN || 10)}" aria-label="How many blank lines to add"><span class="muted">lines</span></span>
          <button type="button" class="btn" data-act="paste-open">${ic('copy')}Paste from Excel</button>
          <p class="sm-note" style="margin:0;flex-basis:100%">No limit on lines. Press Enter to move to the next line; Enter on the last line adds a new one. Empty lines are dropped when you save.</p>
        </div>
        <div class="totals" id="fTotals">${totalsHtml(d)}</div>
      </div>
      <div class="err" id="fErr" role="alert">${esc(d._err)}</div>
    </div>
    <div class="modal-f sticky"><span class="fcount" id="fCount">${countHtml(d)}</span><button type="button" class="btn" data-act="close-form">Cancel</button><button type="button" class="btn primary" data-act="save-order" id="fSave">${d.id ? 'Save changes' : 'Create order'}</button></div>
  </form></div>`;
  setLayer('form', html);
}
function totalsHtml(d) { const c = calc({ ...d, cancelled: false }); return `<span>Subtotal</span><span>${inr(c.gross, 2)}</span><span>Discount</span><span>${c.disc ? '−' + inr(c.disc, 2) : '—'}</span><span>GST</span><span>${inr(c.tax, 2)}</span><span class="grand">Total</span><span class="grand">${inr(c.total, 2)}</span>`; }
const filledItem = it => !!(String(it.desc ?? '').trim() || num(it.qty) || num(it.rate));
function countHtml(d) { const n = d.items.filter(filledItem).length; return `<b>${n}</b> line${n === 1 ? '' : 's'} · <b>${inr(calc({ ...d, cancelled: false }).total, 2)}</b>`; }
const CELL = { desc: 'fDesc', qty: 'fQty', unit: 'fUnit', rate: 'fRate', disc: 'fDisc', tax: 'fTax' };
function focusCell(i, k) { setTimeout(() => { const el = document.getElementById((CELL[k] || 'fDesc') + i); if (el) { el.focus(); try { el.select(); } catch (_) {} el.scrollIntoView({ block: 'nearest' }); } }, 15); }
function addLines(n) {
  n = Math.max(1, Math.min(500, parseInt(n, 10) || 1));
  const start = draft.items.length;
  for (let k = 0; k < n; k++) draft.items.push(blankItem());
  paintForm(); focusCell(start, 'desc');
}
const cleanNum = s => { const t = String(s ?? '').replace(/₹|rs\.?|inr|%|,|\s/gi, ''); if (t === '') return ''; return /^-?\d*\.?\d+$/.test(t) ? parseFloat(t) : NaN; };
function parseRows(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n').filter(l => l.trim());
  const tabbed = lines.some(l => l.includes('\t'));
  const out = [];
  lines.forEach((line, idx) => {
    let c = tabbed ? line.split('\t').map(s => s.trim()) : [line.trim()];
    if (c.length >= 2 && /^\d{1,4}\.?$/.test(c[0]) && c[1] && isNaN(cleanNum(c[1]))) c = c.slice(1);
    const qv = cleanNum(c[1]);
    if (idx === 0 && c.length > 1 && c[1] && Number.isNaN(qv)) return;
    let rest = c.slice(2), unit = '';
    if (rest.length && rest[0] !== '' && Number.isNaN(cleanNum(rest[0]))) { unit = rest[0]; rest = rest.slice(1); }
    else if (rest.length >= 2 && rest[0] === '') rest = rest.slice(1);
    const v = x => { const n = cleanNum(x); return Number.isNaN(n) ? '' : n; };
    const it = blankItem();
    it.desc = c[0] || ''; it.qty = v(c[1]); if (unit) it.unit = unit;
    it.rate = v(rest[0]); const dsc = v(rest[1]); if (dsc !== '') it.disc = dsc; const tx = v(rest[2]); if (tx !== '') it.tax = tx;
    if (!it.desc && it.qty === '' && it.rate === '') return;
    out.push(it);
  });
  return out;
}
function openPaste() {
  paintForm();
  pushLayer(`<div class="scrim center" data-scrim="paste"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="pxT" style="width:min(780px,100%)">
    <div class="modal-h"><h2 id="pxT">Paste line items</h2><button type="button" class="xbtn" data-act="close-paste" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b">
      <p class="muted" style="margin:0">Copy the rows from Excel, Google Sheets or the customer's PO and paste them here (Ctrl+V). Keep the columns in this order: <b>Description · Qty · Unit · Rate · Disc % · GST %</b>. A Sr. No. column and a header row are skipped automatically. Unit, Disc and GST can be left out; GST then uses your default.</p>
      <textarea class="input mono" id="pxTxt" rows="9" placeholder="Paste rows here" style="white-space:pre;resize:vertical"></textarea>
      <div class="pxprev" id="pxPrev"><span class="sm-note">Nothing pasted yet.</span></div>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-paste">Cancel</button><button type="button" class="btn primary" data-act="paste-add" id="pxAdd" disabled>Add lines</button></div>
  </div></div>`, 'paste');
  setTimeout(() => document.getElementById('pxTxt')?.focus(), 30);
}
function pastePreview() {
  const rows = parseRows(document.getElementById('pxTxt').value);
  const btn = document.getElementById('pxAdd'), box = document.getElementById('pxPrev');
  btn.disabled = !rows.length; btn.textContent = rows.length ? `Add ${rows.length} line${rows.length === 1 ? '' : 's'}` : 'Add lines';
  if (!rows.length) { box.innerHTML = '<span class="sm-note">No lines recognised yet.</span>'; return; }
  const show = rows.slice(0, 8);
  box.innerHTML = `<b>${rows.length} line${rows.length === 1 ? '' : 's'} recognised · ${inr(rows.reduce((s, it) => s + lineCalc(it).total, 0), 2)} incl. GST</b>
    <div class="tablewrap"><table><thead><tr><th>Description</th><th class="r">Qty</th><th>Unit</th><th class="r">Rate</th><th class="r">Disc</th><th class="r">GST</th></tr></thead><tbody>
    ${show.map(it => `<tr><td>${esc(it.desc) || '<span class="err">missing</span>'}</td><td class="r">${it.qty === '' ? '<span class="err">?</span>' : qf(it.qty)}</td><td>${esc(it.unit)}</td><td class="r">${it.rate === '' ? '—' : inr(it.rate, 2)}</td><td class="r">${num(it.disc) ? qf(it.disc) + '%' : '—'}</td><td class="r">${qf(it.tax)}%</td></tr>`).join('')}
    </tbody></table></div>${rows.length > show.length ? `<span class="sm-note">…and ${rows.length - show.length} more.</span>` : ''}`;
}
function pasteAdd() {
  const rows = parseRows(document.getElementById('pxTxt').value); if (!rows.length) return;
  const m = dispMap(draft);
  draft.items = draft.items.filter(it => filledItem(it) || m[it.id]).concat(rows);
  popLayer('paste'); paintForm(); toast(`${rows.length} line${rows.length === 1 ? '' : 's'} added`);
  focusCell(draft.items.length - rows.length, 'desc');
}

let saving = false;
async function saveOrder() {
  if (saving) return;
  const d = draft; const err = msg => { d._err = msg; const el = document.getElementById('fErr'); if (el) el.textContent = msg; };
  const party = d.party.trim();
  if (!party) return err('Enter the party name.');
  const items = d.items.filter(it => String(it.desc).trim() || num(it.qty) || num(it.rate));
  if (!items.length) return err('Add at least one line item.');
  const m = dispMap(d);
  for (const [i, it] of items.entries()) {
    if (!String(it.desc).trim()) return err(`Line ${i + 1} needs a description.`);
    if (num(it.qty) <= 0) return err(`Line ${i + 1} needs a quantity above zero.`);
    if (num(it.rate) < 0) return err(`Line ${i + 1} has a negative rate.`);
    if (num(it.qty) < (m[it.id] || 0)) return err(`Line ${i + 1}: ${qf(m[it.id])} already dispatched, so quantity can't go below that.`);
  }
  const no = String(d.no).trim() || nextOrderNo(d.date);
  if (S.orders.some(o => o.no === no && o.id !== d.id)) return err(`Order no. ${no} is already used. Change it or clear it for the next number.`);
  saving = true; const btn = document.getElementById('fSave'); if (btn) btn.disabled = true;
  try {
    let cl = S.clients.find(x => x.name.trim().toLowerCase() === party.toLowerCase());
    if (!cl) { const cid = uid('c'); cl = { id: cid, name: party, createdAt: todayStr() }; await put('clients', cid, { name: party, createdAt: todayStr() }); }
    const now = new Date().toISOString();
    const isNew = !d.id; const id = d.id || uid('o');
    const prev = isNew ? null : S.orders.find(o => o.id === id);
    const body = { no, date: d.date || todayStr(), party: cl.name, clientId: cl.id, poNo: d.poNo.trim(), poDate: d.poDate || '', deliveryDate: d.deliveryDate || '', remarks: d.remarks.trim(),
      items: items.map(it => ({ id: it.id, desc: String(it.desc).trim(), qty: num(it.qty), unit: String(it.unit || '').trim(), rate: num(it.rate), disc: num(it.disc), tax: num(it.tax) })),
      dispatches: d.dispatches || [], cancelled: !!(prev && prev.cancelled), createdAt: prev?.createdAt || now, updatedAt: now };
    await put('orders', id, body);
    const tot = calc(body).total;
    await log(isNew ? `Booked ${no} for ${cl.name} · ${inr(tot)}` : `Edited ${no} (${cl.name})`, id);
    popLayer('form'); draft = null;
    toast(isNew ? `Order ${no} created` : `Order ${no} saved`);
    if (isNew && S.route !== 'orders' && S.route !== 'dashboard') go('orders');
    if (isNew) openOrder(id);
  } catch (_) { if (btn) btn.disabled = false; }
  finally { saving = false; }
}

/* ---------- Dispatch ---------- */
let disp = null;
function openDispatch() {
  const o = S.orders.find(x => x.id === S.openOrder); if (!o) return;
  disp = { orderId: o.id, date: todayStr(), ref: '', note: '', q: {}, _err: '' };
  pushLayer('', 'disp'); paintDispatch();
}
function paintDispatch() {
  const o = S.orders.find(x => x.id === disp.orderId); if (!o) return popLayer('disp');
  const m = dispMap(o);
  const rows = (o.items || []).map(it => { const pq = Math.max(0, num(it.qty) - (m[it.id] || 0)); return `<tr><td style="min-width:180px">${esc(it.desc)}</td><td class="r">${qf(it.qty)}</td><td class="r">${qf(pq)}</td><td style="width:110px">${pq > 0 ? `<input class="input" type="number" min="0" max="${pq}" step="any" id="dq-${esc(it.id)}" data-dq="${esc(it.id)}" value="${esc(disp.q[it.id] ?? '')}" placeholder="0" aria-label="Dispatch quantity for ${esc(it.desc)}" style="text-align:right;font-family:var(--f-mono)">` : '<span class="chip done">Complete</span>'}</td></tr>`; }).join('');
  setLayer('disp', `<div class="scrim center" data-scrim="disp"><form class="modal" id="dispForm" role="dialog" aria-modal="true" aria-labelledby="dT" novalidate style="width:min(720px,100%)">
    <div class="modal-h"><div><div class="eyebrow">${esc(o.party)}</div><h2 id="dT">Record dispatch · <span class="mono">${esc(o.no)}</span></h2></div><button type="button" class="xbtn" data-act="close-disp" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b">
      <div class="fgrid"><div class="field"><label for="dDate">Dispatch date</label><input class="input" type="date" id="dDate" data-xk="date" value="${esc(disp.date)}"></div>
      <div class="field"><label for="dRef">Invoice / challan no.</label><input class="input" id="dRef" data-xk="ref" value="${esc(disp.ref)}"></div>
      <div class="field span2"><label for="dNote">Note</label><input class="input" id="dNote" data-xk="note" value="${esc(disp.note)}" placeholder="Vehicle no., transporter, LR no."></div></div>
      <div class="tablewrap"><table class="itemtable"><thead><tr><th>Item</th><th class="r">Ordered</th><th class="r">Pending</th><th class="r">Dispatch now</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div><button type="button" class="btn sm" data-act="fill-pending">Fill all pending</button></div>
      <div class="err" id="dErr" role="alert">${esc(disp._err)}</div>
    </div>
    <div class="modal-f"><button type="button" class="btn" data-act="close-disp">Cancel</button><button type="submit" class="btn primary" id="dSave">${ic('truck')}Save dispatch</button></div></form></div>`);
}
async function saveDispatch() {
  if (saving) return;
  const o = S.orders.find(x => x.id === disp.orderId); if (!o) return;
  const m = dispMap(o); const lines = []; const err = t => { disp._err = t; document.getElementById('dErr').textContent = t; };
  for (const it of o.items || []) { const q = num(disp.q[it.id]); if (!q) continue; const pq = num(it.qty) - (m[it.id] || 0);
    if (q < 0) return err('Quantities must be zero or more.');
    if (q > pq + 1e-9) return err(`${it.desc}: only ${qf(pq)} pending.`);
    lines.push({ itemId: it.id, qty: q }); }
  if (!lines.length) return err('Enter a quantity for at least one item.');
  if (!disp.date) return err('Enter the dispatch date.');
  saving = true; document.getElementById('dSave').disabled = true;
  try {
    const { id, ...body } = clone(o);
    body.dispatches = [...(body.dispatches || []), { id: uid('d'), date: disp.date, ref: disp.ref.trim(), note: disp.note.trim(), lines }];
    body.updatedAt = new Date().toISOString();
    await put('orders', o.id, body);
    const val = lines.reduce((s, l) => s + num(l.qty) * lineCalc(o.items.find(x => x.id === l.itemId)).unitNet, 0);
    await log(`Dispatched ${inr(val)} against ${o.no} (${o.party})${disp.ref ? ' · ' + disp.ref.trim() : ''}`, o.id);
    popLayer('disp'); toast('Dispatch recorded');
  } catch (_) { const b = document.getElementById('dSave'); if (b) b.disabled = false; }
  finally { saving = false; }
}

/* ---------- Clients ---------- */
function clientStats() {
  const m = new Map();
  S.orders.forEach(o => { const k = o.clientId; if (!k) return; const r = m.get(k) || { n: 0, val: 0, pend: 0, last: '' }; const c = C(o); if (!o.cancelled) { r.n++; r.val += c.total; } r.pend += c.live ? c.pend : 0; if (o.date > r.last) r.last = o.date; m.set(k, r); });
  return m;
}
function vClients() {
  const head = `<div class="pagehead"><div><h1>Parties</h1><div class="sub">Customers you book orders for. New names typed in an order are added here automatically.</div></div><div class="actions">${S.canWrite ? `<button class="btn primary" data-act="new-client">${ic('plus')}Add Party</button>` : ''}</div></div>`;
  if (!ready()) return head + loadingBlock;
  if (!S.clients.length) return head + `<div class="panel"><div class="empty"><b>No parties yet</b><span>Add your customers with GSTIN and contact so every order picks them up.</span>${S.canWrite ? `<button class="btn primary" data-act="new-client">${ic('plus')}Add Party</button>` : ''}</div></div>`;
  const st = clientStats();
  const rows = S.clients.slice().sort((a, b) => (st.get(b.id)?.pend || 0) - (st.get(a.id)?.pend || 0) || a.name.localeCompare(b.name));
  return head + `<section class="panel"><div class="tablewrap"><table><thead><tr><th>Party</th><th>GSTIN</th><th>City</th><th>Contact</th><th class="r">Orders</th><th class="r">Order value</th><th class="r">Pending</th><th>Last order</th></tr></thead><tbody>
  ${rows.map(cl => { const s = st.get(cl.id) || { n: 0, val: 0, pend: 0, last: '' }; return `<tr class="click" data-client="${esc(cl.id)}" tabindex="0"><td class="party">${esc(cl.name)}</td><td class="mono">${esc(cl.gstin || '—')}</td><td>${esc(cl.city || '—')}</td><td>${esc(cl.contact || '')}${cl.phone ? `<div class="sm-note mono">${esc(cl.phone)}</div>` : ''}${!cl.contact && !cl.phone ? '—' : ''}</td><td class="r">${s.n}</td><td class="r">${inr(s.val)}</td><td class="r">${s.pend ? `<b>${inr(s.pend)}</b>` : '—'}</td><td class="num">${fdate(s.last)}</td></tr>`; }).join('')}
  </tbody></table></div></section>`;
}
let cdraft = null;
function openClientForm(id) {
  const cl = id ? S.clients.find(x => x.id === id) : null;
  cdraft = cl ? clone(cl) : { id: null, name: '', gstin: '', city: '', contact: '', phone: '', email: '', address: '' };
  const n = cl ? (clientStats().get(cl.id)?.n || 0) + S.orders.filter(o => o.clientId === cl.id && o.cancelled).length : 0;
  const f = (k, label, extra = '') => `<div class="field ${extra}"><label for="c_${k}">${label}</label><input class="input" id="c_${k}" data-ck="${k}" value="${esc(cdraft[k] || '')}" ${S.canWrite ? '' : 'readonly'}></div>`;
  pushLayer(`<div class="scrim center" data-scrim="client"><form class="modal narrow" id="clientForm" role="dialog" aria-modal="true" aria-labelledby="cT" novalidate>
    <div class="modal-h"><h2 id="cT">${cl ? esc(cl.name) : 'Add party'}</h2><button type="button" class="xbtn" data-act="close-client" aria-label="Close">${ic('x')}</button></div>
    <div class="modal-b"><div class="fgrid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
      ${f('name', 'Party name *', 'span2')}${f('gstin', 'GSTIN')}${f('city', 'City')}${f('contact', 'Contact person')}${f('phone', 'Phone')}${f('email', 'Email', 'span2')}${f('address', 'Address', 'span2')}
    </div><div class="err" id="cErr" role="alert"></div>
    ${cl && n ? `<p class="sm-note" style="margin:0">${n} order${n === 1 ? '' : 's'} booked for this party. Renaming updates the name on all of them.</p>` : ''}</div>
    <div class="modal-f">${cl && S.canWrite ? `<button type="button" class="btn ghost danger" data-act="delete-client" style="margin-right:auto" ${n ? 'disabled title="Delete or move this party\'s orders first"' : ''}>Delete</button>` : ''}<button type="button" class="btn" data-act="close-client">${S.canWrite ? 'Cancel' : 'Close'}</button>${S.canWrite ? `<button type="submit" class="btn primary" id="cSave">${cl ? 'Save' : 'Add party'}</button>` : ''}</div>
  </form></div>`, 'client');
  setTimeout(() => document.getElementById('c_name')?.focus(), 40);
}
async function saveClient() {
  if (saving) return;
  const d = cdraft; const name = (d.name || '').trim(); const errEl = document.getElementById('cErr');
  if (!name) { errEl.textContent = 'Enter the party name.'; return; }
  if (S.clients.some(c => c.id !== d.id && c.name.trim().toLowerCase() === name.toLowerCase())) { errEl.textContent = 'A party with this name already exists.'; return; }
  const gst = (d.gstin || '').trim().toUpperCase();
  if (gst && !/^[0-9]{2}[A-Z0-9]{13}$/.test(gst)) { errEl.textContent = 'GSTIN should be 15 characters, starting with the 2-digit state code.'; return; }
  saving = true; document.getElementById('cSave').disabled = true;
  try {
    const id = d.id || uid('c'); const prev = S.clients.find(c => c.id === id);
    const body = { name, gstin: gst, city: (d.city || '').trim(), contact: (d.contact || '').trim(), phone: (d.phone || '').trim(), email: (d.email || '').trim(), address: (d.address || '').trim(), createdAt: prev?.createdAt || todayStr() };
    await put('clients', id, body);
    if (prev && prev.name !== name) { for (const o of S.orders.filter(o => o.clientId === id)) { const { id: oid, ...ob } = clone(o); ob.party = name; await put('orders', oid, ob); } }
    await log(prev ? `Updated party ${name}` : `Added party ${name}`);
    popLayer('client'); toast(prev ? 'Party saved' : 'Party added');
  } catch (_) { const b = document.getElementById('cSave'); if (b) b.disabled = false; }
  finally { saving = false; }
}

/* ---------- Reports ---------- */
function reportData(kind) {
  if (kind === 'party') {
    const rows = pendingByParty(); const tot = rows.reduce((s, r) => s + r.pend, 0);
    return { head: ['Party', 'Open orders', 'Overdue', 'Oldest open order', 'Pending value (₹)', 'Share'], align: [0, 1, 1, 0, 1, 1],
      rows: rows.map(r => [r.name, r.orders, r.late, fdate(r.oldest), Math.round(r.pend), tot ? (r.pend / tot * 100).toFixed(1) + '%' : '']),
      foot: ['Total', rows.reduce((s, r) => s + r.orders, 0), rows.reduce((s, r) => s + r.late, 0), '', Math.round(tot), '100%'], money: [4] };
  }
  if (kind === 'value') {
    const rows = S.orders.filter(o => C(o).live).sort((a, b) => C(b).pend - C(a).pend).map(o => { const c = C(o); return [o.no, o.party, fdate(o.date), fdate(o.deliveryDate), Math.round(c.progress * 100) + '%', Math.round(c.total), Math.round(c.pend)]; });
    return { head: ['Order no.', 'Party', 'Order date', 'Delivery by', 'Dispatched', 'Order value (₹)', 'Pending value (₹)'], align: [0, 0, 0, 0, 1, 1, 1], rows,
      foot: ['Total', `${rows.length} orders`, '', '', '', rows.reduce((s, r) => s + r[5], 0), rows.reduce((s, r) => s + r[6], 0)], money: [5, 6] };
  }
  if (kind === 'items') {
    const rows = [];
    sortOrders(S.orders).forEach(o => { const c = C(o); if (!c.live) return; (o.items || []).forEach((it, i) => { const l = c.lines[i]; if (l.pendQty <= 0) return; rows.push([o.no, o.party, fdate(o.date), fdate(o.deliveryDate), it.desc, qf(it.qty), qf(l.disp), qf(l.pendQty), it.unit || '', Math.round(l.pendVal)]); }); });
    return { head: ['Order no.', 'Party', 'Order date', 'Delivery by', 'Item', 'Ordered', 'Dispatched', 'Pending qty', 'Unit', 'Pending value (₹)'], align: [0, 0, 0, 0, 0, 1, 1, 1, 0, 1],
      rows, foot: ['Total', '', '', '', `${rows.length} lines`, '', '', '', '', Math.round(rows.reduce((s, r) => s + r[9], 0))], money: [9] };
  }
  if (kind === 'month') {
    const m = new Map();
    S.orders.forEach(o => { if (o.cancelled) return; const k = (o.date || '').slice(0, 7); const r = m.get(k) || { n: 0, val: 0, disp: 0 }; const c = C(o); r.n++; r.val += c.total; r.disp += c.dispVal; m.set(k, r); });
    const rows = [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, r]) => { const [y, mo] = k.split('-'); return [`${MON[+mo - 1]} ${y}`, r.n, Math.round(r.val), Math.round(r.disp), Math.round(r.val - r.disp)]; });
    return { head: ['Month booked', 'Orders', 'Booked value (₹)', 'Dispatched (₹)', 'Still pending (₹)'], align: [0, 1, 1, 1, 1], rows,
      foot: ['Total', rows.reduce((s, r) => s + r[1], 0), rows.reduce((s, r) => s + r[2], 0), rows.reduce((s, r) => s + r[3], 0), rows.reduce((s, r) => s + r[4], 0)], money: [2, 3, 4] };
  }
}
const REPORTS = [['party', 'Pending by party'], ['value', 'Pending by value'], ['items', 'Pending line items'], ['month', 'Monthly booking']];
function vReports() {
  const head = `<div class="pagehead"><div><h1>Reports</h1><div class="sub">Values include GST, net of line discounts. Cancelled orders are left out.</div></div></div>`;
  if (!ready()) return head + loadingBlock;
  const r = reportData(S.report);
  const cell = (v, i) => (r.money.includes(i) && typeof v === 'number') ? inr(v) : esc(v);
  const table = r.rows.length ? `<div class="tablewrap"><table><thead><tr>${r.head.map((h, i) => `<th class="${r.align[i] ? 'r' : ''}">${esc(h.replace(' (₹)', ''))}</th>`).join('')}</tr></thead><tbody>${r.rows.map(row => `<tr>${row.map((v, i) => `<td class="${r.align[i] ? 'r' : ''}">${cell(v, i)}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${r.foot.map((v, i) => `<td class="${r.align[i] ? 'r' : ''}">${cell(v, i)}</td>`).join('')}</tr></tfoot></table></div>`
    : `<div class="empty"><b>Nothing to report</b><span>${S.report === 'month' ? 'Book an order to see monthly totals.' : 'No pending dispatches right now.'}</span></div>`;
  return head + `<section class="panel"><div class="tabs" role="tablist">${REPORTS.map(([k, l]) => `<button role="tab" aria-selected="${S.report === k}" data-report="${k}">${l}</button>`).join('')}</div>
    <div class="panel-h" style="border-bottom:0"><span class="sm-note">${r.rows.length} row${r.rows.length === 1 ? '' : 's'} · as of ${fdate(todayStr())}</span><div class="actions"><button class="btn sm" data-act="csv" ${r.rows.length ? '' : 'disabled'}>${ic('dl')}Download CSV</button><button class="btn sm" data-act="copy-report" ${r.rows.length ? '' : 'disabled'}>${ic('copy')}Copy for Excel</button></div></div>${table}</section>`;
}
function reportText(sep) {
  const r = reportData(S.report);
  const q = v => { const s = String(v ?? ''); return sep === ',' && /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s.replace(/\t/g, ' '); };
  return [r.head, ...r.rows, r.foot].map(row => row.map(q).join(sep)).join('\n');
}

/* ---------- Activity ---------- */
function vActivity() {
  const head = `<div class="pagehead"><div><h1>Activity</h1><div class="sub">Bookings, edits and dispatches, newest first.</div></div></div>`;
  if (!S.activity.length) return head + `<div class="panel"><div class="empty"><b>No activity yet</b><span>Every order you book, edit or dispatch is logged here.</span></div></div>`;
  let day = '', out = '';
  S.activity.forEach(a => { const local = a.at ? new Date(a.at) : null; const dk = local ? local.toDateString() : '';
    if (dk !== day) { day = dk; out += `<div class="act-day">${local ? local.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : ''}</div>`; }
    const txt = esc(a.text) + (a.by ? ` <span class="sm-note">· ${esc(a.by)}</span>` : '');
    out += `<div class="act"><time>${local ? local.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }) : ''}</time><span>${a.orderId && S.orders.some(o => o.id === a.orderId) ? `<a href="#orders" data-open="${esc(a.orderId)}" style="color:inherit">${txt}</a>` : txt}</span></div>`; });
  return head + `<section class="panel"><div class="panel-b" style="padding-top:2px">${out}</div></section>`;
}

/* ---------- Settings ---------- */
function vSettings() {
  const s = S.settings; const ro = S.canWrite ? '' : 'readonly';
  return `<div class="pagehead"><div><h1>Settings</h1><div class="sub">Defaults for new orders. Changes apply to everyone using this order book.</div></div></div>
  <section class="panel"><form id="setForm" class="panel-b" novalidate><div class="fgrid">
    <div class="field span2"><label for="sCo">Company name</label><input class="input" id="sCo" value="${esc(s.company)}" ${ro}></div>
    <div class="field"><label for="sPre">Order no. prefix</label><input class="input mono" id="sPre" value="${esc(s.prefix)}" ${ro}></div>
    <div class="field"><label>Next order no.</label><div class="mono" style="padding:8px 0" id="sNext">${esc(nextOrderNo(todayStr()))}</div></div>
    <div class="field"><label for="sTax">Default GST %</label><input class="input" type="number" min="0" max="100" step="any" id="sTax" value="${esc(s.defaultTax)}" ${ro}></div>
    <div class="field"><label for="sUnit">Default unit</label><input class="input" id="sUnit" value="${esc(s.defaultUnit)}" list="units2" ${ro}><datalist id="units2"><option value="Nos"></option><option value="Set"></option><option value="Lot"></option></datalist></div>
  </div>${S.canWrite ? `<div style="margin-top:16px"><button type="submit" class="btn primary">Save settings</button></div>` : ''}<p class="sm-note" style="margin:12px 0 0">Order numbers follow the Indian financial year (April to March): prefix + FY + running number, e.g. <span class="mono">${esc(s.prefix)}${fyOf(todayStr())}/001</span>.</p></form></section>
  <section class="panel"><div class="panel-h"><h2>Storage and logins</h2></div><div class="panel-b muted">Orders, parties and activity are stored in your Supabase database and stay in sync on every device. Only staff emails on the OrderDesk staff list can sign in and see this data.${S.user ? ` You're signed in as <b>${esc(S.user)}</b>.` : ''} ${S.canWrite ? '' : 'You have view-only access.'}</div></section>`;
}

/* ---------- events ---------- */
document.addEventListener('click', async e => {
  if (document.getElementById('appShell').hidden) return;
  const nav = e.target.closest('[data-route]'); if (nav) { e.preventDefault(); go(nav.dataset.route); return; }
  const rb = e.target.closest('[data-route-btn]'); if (rb) { go(rb.dataset.routeBtn); return; }
  const rep = e.target.closest('[data-report]'); if (rep) { S.report = rep.dataset.report; renderAll(); return; }
  const scrim = e.target.classList && e.target.classList.contains('scrim') ? e.target : null;
  if (scrim) { closeTop(); return; }
  const a = e.target.closest('[data-act]');
  if (!a) {
    const op = e.target.closest('[data-open]'); if (op) { e.preventDefault(); openOrder(op.dataset.open); return; }
    const cl = e.target.closest('[data-client]'); if (cl) { openClientForm(cl.dataset.client); return; }
    return;
  }
  const act = a.dataset.act;
  switch (act) {
    case 'sign-out': signOut && signOut(); break;
    case 'new-order': openOrderForm(); break;
    case 'new-client': openClientForm(); break;
    case 'close-order': closeOrder(); break;
    case 'close-form': popLayer('form'); draft = null; break;
    case 'close-disp': popLayer('disp'); break;
    case 'close-client': popLayer('client'); break;
    case 'clear-filters': S.q = ''; S.status = 'all'; S.party = 'all'; renderAll(); break;
    case 'add-item': draft.items.push(blankItem()); paintForm(); setTimeout(() => document.getElementById('fDesc' + (draft.items.length - 1))?.focus(), 20); break;
    case 'rm-item': { const i = +a.dataset.i; draft.items.splice(i, 1); if (!draft.items.length) draft.items.push(blankItem()); paintForm(); break; }
    case 'dup-item': { const i = +a.dataset.i; draft.items.splice(i + 1, 0, { ...clone(draft.items[i]), id: blankItem().id }); paintForm(); focusCell(i + 1, 'qty'); break; }
    case 'ins-item': { const i = +a.dataset.i; draft.items.splice(i + 1, 0, blankItem()); paintForm(); focusCell(i + 1, 'desc'); break; }
    case 'add-n': addLines(document.getElementById('fAddN')?.value); break;
    case 'paste-open': openPaste(); break;
    case 'paste-add': pasteAdd(); break;
    case 'close-paste': popLayer('paste'); break;
    case 'save-order': saveOrder(); break;
    case 'edit-order': openOrderForm(S.openOrder); break;
    case 'dispatch': openDispatch(); break;
    case 'fill-pending': { const o = S.orders.find(x => x.id === disp.orderId); const m = dispMap(o); (o.items || []).forEach(it => { const p = num(it.qty) - (m[it.id] || 0); if (p > 0) disp.q[it.id] = p; }); paintDispatch(); break; }
    case 'cf-yes': popLayer('confirm'); confirmResolve && confirmResolve(true); confirmResolve = null; break;
    case 'cf-no': popLayer('confirm'); confirmResolve && confirmResolve(false); confirmResolve = null; break;
    case 'cancel-order': case 'reopen': {
      const o = S.orders.find(x => x.id === S.openOrder); if (!o) break;
      if (act === 'cancel-order' && !(await confirmBox(`Cancel ${o.no}?`, 'The order stays on record but drops out of pending value and reports. You can reopen it later.', 'Cancel order'))) break;
      const { id, ...b } = clone(o); b.cancelled = act === 'cancel-order'; b.updatedAt = new Date().toISOString();
      try { await put('orders', id, b); await log(`${b.cancelled ? 'Cancelled' : 'Reopened'} ${o.no} (${o.party})`, id); toast(b.cancelled ? 'Order cancelled' : 'Order reopened'); } catch (_) {}
      break; }
    case 'delete-order': {
      const o = S.orders.find(x => x.id === S.openOrder); if (!o) break;
      if (!(await confirmBox(`Delete ${o.no}?`, `This removes the order and its ${(o.dispatches || []).length} dispatch record(s) for good. To keep a record, cancel it instead.`))) break;
      try { await del('orders', o.id); closeOrder(); await log(`Deleted ${o.no} (${o.party})`); toast('Order deleted'); } catch (_) {}
      break; }
    case 'undo-dispatch': {
      const o = S.orders.find(x => x.id === S.openOrder); if (!o) break; const did = a.dataset.id; const dd = (o.dispatches || []).find(x => x.id === did);
      if (!(await confirmBox('Remove this dispatch?', `The quantities from ${fdate(dd?.date)}${dd?.ref ? ' (' + dd.ref + ')' : ''} go back to pending.`, 'Remove'))) break;
      const { id, ...b } = clone(o); b.dispatches = b.dispatches.filter(x => x.id !== did); b.updatedAt = new Date().toISOString();
      try { await put('orders', id, b); await log(`Removed a dispatch from ${o.no}`, id); toast('Dispatch removed'); } catch (_) {}
      break; }
    case 'delete-client': {
      const cl = S.clients.find(x => x.id === cdraft?.id); if (!cl) break;
      if (!(await confirmBox(`Delete ${cl.name}?`, 'This party has no orders. It will be removed from your list.'))) break;
      try { await del('clients', cl.id); popLayer('client'); await log(`Deleted party ${cl.name}`); toast('Party deleted'); } catch (_) {}
      break; }
    case 'csv': {
      const name = { party: 'pending-by-party', value: 'pending-by-value', items: 'pending-line-items', month: 'monthly-booking' }[S.report] + '-' + todayStr() + '.csv';
      try { await downloads.save({ filename: name, data: '\ufeff' + reportText(',') }); toast('CSV saved'); }
      catch (_) { toast('Download failed. Use Copy for Excel instead.', true); }
      break; }
    case 'copy-report': {
      const txt = reportText('\t');
      try { await navigator.clipboard.writeText(txt); toast('Copied. Paste into Excel or Sheets.'); }
      catch (_) { showCopyFallback(txt); }
      break; }
    case 'close-copy': popLayer('copy'); break;
  }
});
function showCopyFallback(txt) {
  pushLayer(`<div class="scrim center" data-scrim="copy"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="cpT"><div class="modal-h"><h2 id="cpT">Copy report</h2><button class="xbtn" data-act="close-copy" aria-label="Close">${ic('x')}</button></div><div class="modal-b"><p class="sm-note" style="margin:0">Select all the text below (Ctrl+A), copy it, and paste into Excel.</p><textarea class="input mono" id="cpTxt" rows="12" readonly style="white-space:pre">${esc(txt)}</textarea></div></div></div>`, 'copy');
  setTimeout(() => { const t = document.getElementById('cpTxt'); t?.focus(); t?.select(); }, 30);
}
function closeTop() {
  const top = layers[layers.length - 1]; if (!top) return;
  if (top.key === 'order') closeOrder();
  else if (top.key === 'confirm') { popLayer('confirm'); confirmResolve && confirmResolve(false); confirmResolve = null; }
  else { popLayer(top.key); if (top.key === 'form') draft = null; }
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && layers.length) { e.preventDefault(); closeTop(); return; }
  const t = e.target;
  if (e.key === 'Enter' && draft && t.tagName === 'INPUT' && t.closest && t.closest('#orderForm') && !t.hasAttribute('list')) {
    e.preventDefault();
    if (t.dataset.it != null) { const i = +t.dataset.it; if (i >= draft.items.length - 1) { draft.items.push(blankItem()); paintForm(); focusCell(i + 1, 'desc'); } else focusCell(i + 1, t.dataset.k); }
    else if (t.id === 'fAddN') addLines(t.value);
    else focusCell(0, 'desc');
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open],[data-client]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('paste', e => {
  const t = e.target;
  if (!draft || !t.dataset || t.dataset.it == null) return;
  const txt = (e.clipboardData && e.clipboardData.getData('text')) || '';
  if (!/[\n\t]/.test(txt.trim())) return;
  const rows = parseRows(txt); if (!rows.length) return;
  e.preventDefault();
  const i = +t.dataset.it, cur = draft.items[i], replace = !filledItem(cur) && !dispMap(draft)[cur.id];
  draft.items.splice(replace ? i : i + 1, replace ? 1 : 0, ...rows);
  paintForm(); toast(`${rows.length} line${rows.length === 1 ? '' : 's'} pasted`); focusCell(replace ? i : i + 1, 'desc');
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'oq') { S.q = t.value; renderAll(); return; }
  if (draft && t.dataset.it != null) {
    const i = +t.dataset.it; draft.items[i][t.dataset.k] = t.value;
    const amt = document.getElementById('fAmt' + i); if (amt) amt.textContent = inr(lineCalc(draft.items[i]).total, 2);
    const tot = document.getElementById('fTotals'); if (tot) tot.innerHTML = totalsHtml(draft);
    const cnt = document.getElementById('fCount'); if (cnt) cnt.innerHTML = countHtml(draft); return;
  }
  if (draft && t.id === 'fAddN') { draft._addN = t.value; return; }
  if (t.id === 'pxTxt') { pastePreview(); return; }
  if (draft && t.dataset.dk) {
    draft[t.dataset.dk] = t.value;
    if (t.dataset.dk === 'no') draft._autoNo = false;
    if (t.dataset.dk === 'date' && draft._autoNo && !draft.id) { draft.no = nextOrderNo(t.value || todayStr()); const n = document.getElementById('fNo'); if (n) n.value = draft.no; }
    return;
  }
  if (disp && t.dataset.dq) { disp.q[t.dataset.dq] = t.value; return; }
  if (disp && t.dataset.xk) { disp[t.dataset.xk] = t.value; return; }
  if (cdraft && t.dataset.ck) { cdraft[t.dataset.ck] = t.value; return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'ost') { S.status = t.value; renderAll(); }
  if (t.id === 'opt') { S.party = t.value; renderAll(); }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (!['orderForm', 'dispForm', 'clientForm', 'setForm'].includes(f.id)) return;
  e.preventDefault();
  if (f.id === 'orderForm') saveOrder();
  else if (f.id === 'dispForm') saveDispatch();
  else if (f.id === 'clientForm') saveClient();
  else if (f.id === 'setForm') {
    const body = { company: document.getElementById('sCo').value.trim() || 'J.J. Industries', prefix: document.getElementById('sPre').value.trim() || 'SO/', defaultTax: num(document.getElementById('sTax').value), defaultUnit: document.getElementById('sUnit').value.trim() || 'Nos' };
    try { await putSettings(body); await log('Updated settings'); toast('Settings saved'); } catch (_) {}
  }
});
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== S.route && ROUTES.some(r => r[0] === h)) { S.route = h; renderAll(); } });

/* ---------- boot ---------- */
window.ODStore.start(ctx => {
  db = ctx.db; downloads = ctx.downloads; signOut = ctx.signOut; S.user = ctx.user.email; S.mode = 'live';
  try { const r = localStorage.getItem('od-route'); const h = location.hash.slice(1); S.route = ROUTES.some(x => x[0] === h) ? h : ROUTES.some(x => x[0] === r) ? r : 'dashboard'; } catch (_) {}
  renderAll();
  const mapSnap = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));
  const onErr = e => { if (e && e.code === 'invalid_argument') { S.canWrite = false; renderAll(); } else toast('Could not load data. Check your connection.', true); };
  db.collection('clients').onSnapshot(s => { S.clients = mapSnap(s); S.loaded.clients = true; dataChanged(); }, onErr);
  db.collection('orders').onSnapshot(s => { S.orders = mapSnap(s); S.loaded.orders = true; dataChanged(); }, onErr);
  db.collection('activity').orderBy('at', 'desc').limit(200).onSnapshot(s => { S.activity = mapSnap(s); renderAll(); }, onErr);
  db.doc('config/settings').onSnapshot(s => { if (s.exists) { S.settings = { ...S.settings, ...s.data() }; renderAll(); } }, onErr);
});
})();
