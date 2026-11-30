// Mobile nav. Same logic as the other XR-* pages.
(function setupMobileNav() {
  const openBtn  = document.getElementById('nav-open');
  const closeBtn = document.getElementById('nav-close');
  const overlay  = document.getElementById('mobile-nav');
  if (!openBtn || !closeBtn || !overlay) return;
  const open  = () => { overlay.style.display = 'flex'; openBtn.setAttribute('aria-expanded','true'); document.body.style.overflow = 'hidden'; };
  const close = () => { overlay.style.display = 'none'; openBtn.setAttribute('aria-expanded','false'); document.body.style.overflow = ''; };
  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  window.addEventListener('resize', () => { if (window.innerWidth >= 1024) close(); });
})();

// Lending vaults and loans. One Pulse call; every string from the API is set
// with textContent, never as HTML. Amounts arrive as exact decimal strings in
// each vault's own asset and are never converted to dollars.
const LENDING_URL = 'https://pulse.xrpl-utilities.io/stats/lending?history_days=8';
const REFRESH_MS = 5 * 60 * 1000;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== null) e.textContent = String(text);
  return e;
}
function setText(id, text) {
  const e = document.getElementById(id);
  if (e) e.textContent = text;
}
function fmtInt(n) {
  return (typeof n === 'number' && isFinite(n)) ? Math.round(n).toLocaleString('en-US') : '-';
}
// Exact decimal string -> short display. Big numbers get K/M/B, small ones
// keep up to 2 decimals. Anything that is not a plain decimal shows "-".
function fmtAmount(s) {
  if (typeof s !== 'string' || !/^-?\d+(\.\d+)?$/.test(s)) return '-';
  const n = Number(s);
  if (!isFinite(n)) return '-';
  const a = Math.abs(n);
  const short = (v, d) => v.toFixed(d).replace(/\.?0+$/, '');
  if (a >= 1e9) return short(n / 1e9, 2) + 'B';
  if (a >= 1e6) return short(n / 1e6, 2) + 'M';
  if (a >= 1e4) return short(n / 1e3, 1) + 'K';
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}
function shortAccount(a) {
  return (typeof a === 'string' && /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(a)) ? a.slice(0, 8) + '…' + a.slice(-4) : '';
}
function dayEt(ts) {
  if (typeof ts !== 'number' || !isFinite(ts)) return '-';
  return new Date(ts * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
}
function timeEt(ts) {
  return new Date(ts * 1000).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
}
// Two tokens can share a name (anyone can issue "USD"), so rows other than
// XRP and RLUSD carry who issued them, or the MPT's ID.
function assetCell(r) {
  const td = el('td', 'py-2 pr-3 font-medium text-white', r.asset);
  const key = typeof r.asset_key === 'string' ? r.asset_key : '';
  let hint = '';
  const mpt = /^MPT\.([0-9A-F]{48})$/.exec(key);
  const issuer = key.slice(key.lastIndexOf('.') + 1);
  if (mpt) hint = 'ID ' + mpt[1].slice(0, 8) + '…' + mpt[1].slice(-4);
  else if (r.asset !== 'XRP' && r.asset !== 'RLUSD' && shortAccount(issuer)) hint = 'issued by ' + shortAccount(issuer);
  if (hint) td.append(el('span', 'block text-xs font-normal font-mono text-muted', hint));
  return td;
}
function unitLabel(row) {
  if (row.unit === 'raw MPT units') return 'units';
  return row.asset;
}

function deltaEl(cur, prev) {
  if (typeof cur !== 'number' || typeof prev !== 'number') return null;
  const d = cur - prev;
  if (d === 0) return el('span', 'tabular-nums text-muted', 'no change since yesterday');
  const up = d > 0;
  return el('span', 'tabular-nums ' + (up ? 'text-emerald-400' : 'text-red-400'),
    (up ? '▲ +' : '▼ −') + fmtInt(Math.abs(d)) + ' since yesterday');
}
function setDelta(id, cur, prev) {
  const box = document.getElementById(id);
  if (!box) return;
  box.replaceChildren();
  const d = deltaEl(cur, prev);
  if (d) box.append(d);
}

function renderAssets(rows) {
  const body = document.getElementById('assets');
  body.replaceChildren();
  if (!Array.isArray(rows) || !rows.length) {
    const tr = el('tr');
    const td = el('td', 'py-3 text-muted', 'No lending vaults yet. The first one shows here shortly after it opens.');
    td.setAttribute('colspan', '6');
    tr.append(td);
    body.append(tr);
    return;
  }
  for (const r of rows.slice(0, 12)) {
    const tr = el('tr', 'border-t border-border/70');
    const unit = unitLabel(r);
    tr.append(
      assetCell(r),
      el('td', 'py-2 pr-3 text-right tabular-nums', fmtInt(r.vaults)),
      el('td', 'py-2 pr-3 text-right tabular-nums', fmtAmount(r.deposited) + ' ' + unit),
      el('td', 'py-2 pr-3 text-right tabular-nums', fmtAmount(r.lent_out) + ' ' + unit),
      el('td', 'hidden sm:table-cell py-2 pr-3 text-right tabular-nums', fmtInt(r.loans_active)),
      el('td', 'hidden sm:table-cell py-2 text-right tabular-nums', fmtAmount(r.principal_outstanding) + ' ' + unit),
    );
    body.append(tr);
  }
}

const HEALTH = [
  ['on_time', 'On schedule', 'hb-ok'],
  ['late', 'Payment past due', 'hb-late'],
  ['impaired', 'Marked impaired by the lender', 'hb-impaired'],
  ['defaulted', 'In default', 'hb-default'],
  ['paid_off', 'Paid off', 'hb-paid'],
];
function renderHealth(h, lendingOn) {
  const box = document.getElementById('health');
  box.replaceChildren();
  const total = HEALTH.reduce((s, [k]) => s + (Number.isInteger(h && h[k]) ? h[k] : 0), 0);
  if (!total) {
    box.append(el('p', 'text-sm text-muted', lendingOn ? 'No loans yet. The first one shows here shortly after it is made.' : 'No loans yet. Loans can only be made once the lending vote switches on.'));
    return;
  }
  for (const [k, label, color] of HEALTH) {
    const n = Number.isInteger(h[k]) ? h[k] : 0;
    const row = el('div');
    const top = el('div', 'flex justify-between text-sm mb-1');
    top.append(el('span', 'text-white', label), el('span', 'tabular-nums text-muted', fmtInt(n) + (n === 1 ? ' loan' : ' loans')));
    const bar = el('div', 'health-bar');
    const fill = el('span', color);
    fill.style.width = Math.max(n ? 2 : 0, Math.round((n / total) * 100)) + '%';
    bar.append(fill);
    row.append(top, bar);
    box.append(row);
  }
}

function renderNewest(list) {
  const body = document.getElementById('newest');
  body.replaceChildren();
  if (!Array.isArray(list) || !list.length) {
    const tr = el('tr');
    const td = el('td', 'py-3 text-muted', 'None yet.');
    td.setAttribute('colspan', '5');
    tr.append(td);
    body.append(tr);
    return;
  }
  for (const v of list.slice(0, 10)) {
    const tr = el('tr', 'border-t border-border/70');
    const owner = el('td', 'hidden sm:table-cell py-2 pr-3 font-mono text-xs text-muted');
    const short = shortAccount(v.owner);
    if (short) {
      const a = el('a', 'underline hover:text-white', short);
      a.href = '/follow/?a=' + encodeURIComponent(v.owner);
      owner.append(a);
    } else {
      owner.textContent = '-';
    }
    tr.append(
      el('td', 'py-2 pr-3 font-medium text-white', v.asset),
      el('td', 'py-2 pr-3 text-right tabular-nums', fmtAmount(v.deposited)),
      el('td', 'py-2 pr-3', v.private === true ? 'Approved members only' : 'Anyone'),
      owner,
      el('td', 'hidden sm:table-cell py-2 text-muted', dayEt(v.first_seen)),
    );
    body.append(tr);
  }
}

// What to say about the votes while one of them is still off.
function noteFor(d) {
  const am = (d && d.latest && d.latest.amendments) || {};
  const vault = am.SingleAssetVault, lend = am.LendingProtocol;
  if (vault && vault.enabled !== true) return 'Lending vaults are not switched on yet. The validators are still voting; this page fills in once they are.';
  if (lend && lend.enabled !== true) return 'Vaults are live. Loans switch on separately, once the lending vote holds for two weeks, so the loan figures stay at zero until then.';
  return '';
}

let busy = false;
async function loadLending() {
  if (busy) return;
  busy = true;
  try {
    const r = await fetch(LENDING_URL);
    if (!r.ok) throw new Error('status ' + r.status);
    const d = await r.json();
    const L = d && d.latest;
    if (!L || typeof L.counts !== 'object' || !L.counts) {
      setText('lend-updated', 'The first count is still being taken. Try again in a few minutes.');
      return;
    }
    const c = L.counts, p = (d.previous && d.previous.counts) || {};
    setText('stat-vaults', fmtInt(c.vaults));
    setText('stat-vaults-sub', fmtInt(c.private_vaults) + ' for approved members only');
    setText('stat-loans', fmtInt(c.loans));
    setText('stat-loans-sub', 'From ' + fmtInt(c.loan_brokers) + (c.loan_brokers === 1 ? ' lender' : ' lenders'));
    setDelta('stat-vaults-delta', c.vaults, p.vaults);
    setDelta('stat-loans-delta', c.loans, p.loans);
    const h = L.loan_health || {};
    setText('stat-trouble', fmtInt((h.late || 0) + (h.impaired || 0) + (h.defaulted || 0)));
    renderAssets(L.by_asset);
    const am = L.amendments || {};
    renderHealth(h, !!(am.LendingProtocol && am.LendingProtocol.enabled === true));
    renderNewest(L.newest_vaults);
    let line = 'Updated ' + timeEt(L.generated_at) + '.';
    if (L.coverage === 'partial') line += ' Some vaults or loans could not be read on this pass, so totals may be a little low.';
    if (d.stale) line += ' This count is more than an hour old; a refresh is overdue.';
    setText('lend-updated', line);
    const note = document.getElementById('lend-note');
    const msg = noteFor(d);
    note.textContent = msg;
    note.hidden = !msg;
  } catch (e) {
    setText('lend-updated', 'Couldn’t reach the ledger data just now. Press Refresh in a moment.');
  } finally {
    busy = false;
  }
}

const refreshBtn = document.getElementById('lend-refresh');
if (refreshBtn) refreshBtn.addEventListener('click', loadLending);
loadLending();
if (window.pollWhileVisible) window.pollWhileVisible(loadLending, REFRESH_MS);
