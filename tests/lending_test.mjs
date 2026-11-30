// /lending/ page guards (added 2026-11-30, page ships with the vault switch-on).
//
// Asset labels and owner accounts come from on-chain data via the Pulse API,
// so the page script must never write API text as HTML. Amounts stay in each
// vault's own asset and are never converted to dollars.
//
// Run: node tests/lending_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(repo, f), 'utf8');
let fails = 0;
const check = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++; };

const js = read('assets/pages/lending.js');
const html = read('lending/index.html');

check('lending.js never assigns innerHTML or outerHTML', !/\b(innerHTML|outerHTML|insertAdjacentHTML)\b/.test(js));
check('lending.js has no document.write or eval', !/document\.write|\beval\(/.test(js));
check('lending.js reads the Pulse lending route', js.includes('pulse.xrpl-utilities.io/stats/lending'));
check('page loads lending.js', html.includes('/assets/pages/lending.js'));
check('page has a refresh button', html.includes('id="lend-refresh"'));
check('page says nothing is converted to dollars', /Nothing here is converted to dollars/.test(html));
check('page never names people', /we never name people/.test(html));
check('page states the agent price', html.includes('as JSON for $0.01 a call'));
check('page links lesson 6', html.includes('href="/learn/xrp-ledger-lending-protocol/"'));
check('no em dashes on the page or in the script', !html.includes('\u2014') && !js.includes('\u2014'));
check('page does not use the XR-Vault product name for ledger vaults', !/XR-Vault[^<]*lending/i.test(html.split('MORE PRODUCTS')[0]));
check('worker serves /lending as a page', /"\/lending"/.test(read('_worker.js')) && /"\/lending"/.test(read('wrangler.jsonc')));
check('sitemap lists /lending/', read('sitemap.xml').includes('<loc>https://xrpl-utilities.com/lending/</loc>'));
check('homepage links the tracker', read('index.html').includes('href="/lending/"'));
check('canonical is /lending/', html.includes('<link rel="canonical" href="https://xrpl-utilities.com/lending/" />'));

// Render with hostile strings and check they land as text.
const nodes = [];
function mkEl(tag) {
  const e = { tag, className: '', children: [], style: {}, attrs: {}, _text: '', hidden: false, href: '',
    set textContent(v) { this._text = String(v); }, get textContent() { return this._text; },
    append(...c) { this.children.push(...c); }, replaceChildren() { this.children = []; },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener() {}, querySelectorAll: () => [] };
  nodes.push(e);
  return e;
}
const byId = {};
const doc = {
  getElementById: (id) => (['nav-open', 'nav-close', 'mobile-nav'].includes(id) ? null : (byId[id] ||= mkEl('div'))),
  createElement: mkEl, addEventListener() {}, body: {}, hidden: false,
};
const evil = '<img src=x onerror=alert(1)>';
const OWNER = 'rP2Z5T8zFK7cWSuFfGcGKuTuDXgyyr5ivq';
const latest = {
  generated_at: 1796050000, coverage: 'complete',
  amendments: { SingleAssetVault: { enabled: true }, LendingProtocol: { enabled: false } },
  counts: { vaults: 12, private_vaults: 2, loan_brokers: 3, loans: 7 },
  by_asset: [
    { asset: 'XRP', asset_key: 'XRP', unit: 'XRP', vaults: 5, deposited: '1250000.5', lent_out: '400000', loans_active: 4, principal_outstanding: '380000' },
    { asset: evil, asset_key: evil + '.' + OWNER, unit: 'token units', vaults: 1, deposited: '<b>1</b>', lent_out: '0', loans_active: 0, principal_outstanding: '0' },
    { asset: 'MPT token', asset_key: 'MPT.' + 'AB12'.repeat(12), unit: 'raw MPT units', vaults: 1, deposited: '10000', lent_out: '0', loans_active: 0, principal_outstanding: '0' },
  ],
  loan_health: { on_time: 4, late: 1, impaired: 1, defaulted: 1, paid_off: 0 },
  newest_vaults: [
    { vault_id: 'AB'.repeat(32), asset: 'XRP', deposited: '1000', private: false, owner: OWNER, first_seen: 1796040000 },
    { vault_id: 'CD'.repeat(32), asset: evil, deposited: '5', private: true, owner: 'javascript:alert(1)', first_seen: 1796030000 },
  ],
};
const payload = { stale: false, latest, previous: { counts: { vaults: 10, loans: 7 } } };
const ctx = {
  document: doc, console, encodeURIComponent,
  window: { addEventListener() {}, innerWidth: 1280 },
  fetch: async () => ({ ok: true, json: async () => payload }),
  setInterval() {}, Math, Number, String, Array, Date, isFinite, Error, Object,
};
vm.createContext(ctx);
vm.runInContext(js, ctx);
await new Promise((r) => setTimeout(r, 20));
const texts = nodes.map((n) => n._text);
check('vault count renders', byId['stat-vaults'].textContent === '12');
check('vaults up 2 shows green', (byId['stat-vaults-delta'].children[0] || {})._text?.includes('+2') && byId['stat-vaults-delta'].children[0].className.includes('text-emerald-400'));
check('flat loans show no change', (byId['stat-loans-delta'].children[0] || {})._text === 'no change since yesterday');
check('trouble tile sums past due, impaired and defaulted', byId['stat-trouble'].textContent === '3');
check('hostile asset label is plain text', texts.includes(evil));
check('a non-decimal amount shows a dash, not markup', texts.some((t) => t === '- ' + evil) && !texts.some((t) => t.includes('<b>')));
check('MPT amounts say units, not a currency', texts.includes('10K units'));
check('XRP amounts are shortened', texts.includes('1.25M XRP'));
check('asset table has a row per asset', byId['assets'].children.length === 3);
check('newest table has a row per vault', byId['newest'].children.length === 2);
const links = nodes.filter((n) => n.tag === 'a');
check('owner links go to Follow a wallet', links.some((a) => a.href === '/follow/?a=' + OWNER));
check('a bad owner value never becomes a link', !links.some((a) => String(a.href).includes('javascript')));
check('private vault reads approved members only', texts.includes('Approved members only'));
check('lending-not-yet-on note shows', byId['lend-note'].hidden === false && /Loans switch on separately/.test(byId['lend-note'].textContent));
check('no update cadence is named', !/\d+ minutes/.test(html) && !/\d+ minutes/.test(js));
check('a token row says who issued it', texts.includes('issued by ' + OWNER.slice(0, 8) + '…' + OWNER.slice(-4)));
check('an MPT row shows its short ID', texts.includes('ID AB12AB12…AB12'));
check('XRP has no issuer line', !texts.some((t) => /^issued by|^ID /.test(t) && t.includes('XRP')) && texts.filter((t) => /^issued by |^ID /.test(t)).length === 2);
check('health rows render five states', byId['health'].children.length === 5);

// Once lending is on, an empty loan list must not say the vote is still pending.
latest.loan_health = {};
latest.amendments = { SingleAssetVault: { enabled: true }, LendingProtocol: { enabled: true } };
await vm.runInContext('loadLending()', ctx);
const healthText = byId['health'].children.map((c) => c._text).join(' ');
check('empty loans after switch-on do not mention the vote', healthText.startsWith('No loans yet.') && !/vote/.test(healthText));
check('lend note clears once both votes are on', byId['lend-note'].hidden === true);

if (fails) { console.error(`${fails} lending check(s) failed`); process.exit(1); }
console.log('lending checks passed');
