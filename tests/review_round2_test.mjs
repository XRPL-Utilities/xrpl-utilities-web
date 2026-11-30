// Fixes from the second design review, 2026-10-29.
//
// - Pulse and Trust showed "Couldn't load this column (HTTP 402)" and
//   "(HTTP 402)" when the browser check failed, and the Pulse whale list
//   shimmered forever with "Loading... (stale)".
// - Status showed the raw key "ripple_counterparty_discovery", let long
//   text run past the card, named the RPC node and the payment facilitator,
//   and printed "Last checked" in local time while the site uses UTC.
// - The top nav had no Pricing link and called the Start page "Foundation".
//   With nine links the md (768 px) nav squeezed the logo to nothing.
// - Terms promised a refund policy it didn't have, said XR-Vault never
//   shows USD while Vault leads with a dollar total, and used phrases like
//   "dual-infrastructure ecosystem" and "Reputation Oracle".
//
// Run: node tests/review_round2_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
let fails = 0;
function check(name, cond, extra = '') { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra)); if (!cond) fails++; }

// ---- error copy -----------------------------------------------------------
const token = read('assets/preview-token.js');
const pulse = read('assets/pages/pulse.js');
const trust = read('assets/pages/trust-2.js');
check('preview-token exposes failureMessage', /failureMessage: failureMessage/.test(token));
if (/failureMessage: failureMessage/.test(token)) {
  const ctx = { window: {}, localStorage: { getItem() { return null; } } };
  new Function('window', 'localStorage', token)(ctx.window, ctx.localStorage);
  const m402 = ctx.window.PreviewToken.failureMessage(402);
  const m500 = ctx.window.PreviewToken.failureMessage(500);
  check('402 message names the browser check, no HTTP code', /browser check/.test(m402) && !/HTTP|402/.test(m402), m402);
  check('other failures get a plain retry message', /Reload the page/.test(m500) && !/HTTP|500/.test(m500), m500);
}
check('Pulse column error shows no HTTP code', !/Couldn't load this column \(\$\{col\.error\}\)/.test(pulse) && /col\.error = failureText/.test(pulse));
check('Pulse hides Show more while a column has an error', /if \(col\.error \|\| col\.shown === 0\)/.test(pulse));
check('Pulse whale list replaces its skeleton on a first-load failure', /listEl\.dataset\.loaded/.test(pulse) && /failureText\(e && e\.status\)/.test(pulse));
check('Trust shows no HTTP code', !/\(HTTP ' \+ r\.status/.test(trust) && /failureText\(r\.status\)/.test(trust));
check('Trust drops "Error." and endpoint names', !/'Error\.'/.test(trust) && !/operators endpoint|rollup endpoint/.test(trust));

// ---- status ---------------------------------------------------------------
const status = read('assets/pages/status.js');
check('Status names counterparty discovery', /ripple_counterparty_discovery:\s*\{ name: "Counterparty discovery"/.test(status));
check('Status never shows a raw snake_case key', /function labelFor/.test(status) && !/\{ name: key, desc: "" \}/.test(status));
check('Status does not name the RPC node or facilitator', !/XRPL RPC node|x402 Facilitator|SQLite/.test(status));
check("Status right column wraps without splitting words", /"text-right shrink-0"/.test(status) && /right.style.maxWidth = "50%"/.test(status));
check('Status time is UTC', !/toLocaleTimeString/.test(status));

// ---- nav --------------------------------------------------------------------
const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(path.join(repo, dir), { withFileTypes: true })) {
    if (['tools', 'node_modules', '.git', 'tests'].includes(e.name)) continue;
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) walk(rel); else if (e.name.endsWith('.html')) pages.push(rel);
  }
})('');
for (const p of pages) {
  const html = read(p);
  if (!html.includes('id="nav-open"')) continue;
  // "Start here" became "Learn" (the /learn/ lessons) on 2026-11-30.
  check(`${p}: nav says Learn, not Foundation or Start here`, !html.includes('>Foundation</a>') && !html.includes('>XR-Foundation</a>') && !html.includes('>Start here</a>') && (html.match(/href="\/learn\/"\s+class="[^"]*">Learn<\/a>/g) || []).length >= 3);
  check(`${p}: desktop and mobile nav link Pricing`, (html.match(/href="\/pricing\/"\s+class="[^"]*">Pricing<\/a>/g) || []).length >= 2);
  check(`${p}: desktop nav starts at lg`, html.includes('<nav class="hidden lg:flex items-center gap-x-6 xl:gap-x-8 nav-link whitespace-nowrap">') && html.includes('id="nav-open" class="lg:hidden '));
}
for (const f of fs.readdirSync(path.join(repo, 'assets/pages'))) {
  const src = read('assets/pages/' + f);
  if (/nav-open|mobileNav/.test(src)) check(`${f}: menu closes at the lg breakpoint`, !/innerWidth >= 768\)? *(close|&&)/.test(src));
}
const css = read('assets/tailwind.css');
check('tailwind.css has lg:flex and lg:hidden', css.includes('.lg\\:flex{') && css.includes('.lg\\:hidden{'));

// ---- terms ------------------------------------------------------------------
const terms = read('terms/index.html');
check('Terms has a refunds paragraph', /<strong class="text-white">Refunds\.<\/strong>/.test(terms) && /Fees, Payments &amp; Refunds/.test(terms));
check('Terms lists the fees', terms.includes('Data calls cost $0.01') && terms.includes('$7.50 for 24 hours'));
check('Terms matches Vault dollar totals', !terms.includes('native unit-of-account only') && terms.includes('Dollar totals on the dashboard are estimates') && terms.includes('tokens in other currencies at recent exchange rates') && !terms.includes('dollar-denominated tokens only'));
for (const phrase of ['dual-infrastructure', 'Reputation Oracle', 'Reputation Signal', 'execution layer', 'US-listed', 'AllowTrustLineClawback', 'operator-curated', 'verify-then-work-then-settle']) {
  check(`Terms has no "${phrase}"`, !terms.includes(phrase));
}

// ---- consistency pass ------------------------------------------------------
// No reduced-motion rule anywhere (8 animations kept running on the home
// page); Vault and Lineage jumped by 0.10 and 0.16 CLS on phones when data
// loaded; Sentinel, Trust and Telemetry used narrower hero containers, so
// the logo sat at a different x on each product page.
const input = read('tools/tailwind/input.css');
check('reduced-motion rule in the Tailwind source', /prefers-reduced-motion: reduce[\s\S]*animation-duration/.test(input));
check('reduced-motion rule in the built CSS', /prefers-reduced-motion:reduce\)\{\*,:after,:before\{animation-duration/.test(css));
check('charts skip animation under reduced motion', /prefers-reduced-motion: reduce[\s\S]*Chart\.defaults\.animation = false/.test(read('assets/chart-palette.js')) && /Chart\.defaults\.animation = false/.test(read('assets/pages/telemetry.js')));
check('Lineage as-of keeps its own line on phones', read('lineage/index.html').includes('id="rlusd-asof" class="text-[10px] text-muted font-mono w-full sm:w-auto"'));
check('Vault summary reserves its loaded height on phones', /id="stat-usd-pegged-detail" class="[^"]*min-h-\[2\.6em\]/.test(read('vault/index.html')) && read('vault/index.html').includes('min-h-[7.75rem] sm:min-h-0'));
check('built CSS has the reserved-height classes', css.includes('min-h-\\[7\\.75rem\\]') && css.includes('sm\\:w-auto'));
for (const slug of ['sentinel', 'telemetry', 'pulse', 'trust', 'vault', 'flows', 'lineage']) {
  check(`${slug}: hero uses the 6xl container`, read(slug + '/index.html').includes('<div class="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8">'));
}
for (const slug of ['trust', 'telemetry']) {
  check(`${slug}: no 4xl or 5xl sections left`, !/max-w-(4|5)xl mx-auto px-/.test(read(slug + '/index.html')));
}

// Polish 2026-10-29: Status was six large banners, 4,700 px tall, and left out
// XR-Ledger. Now one row per service, folded while operational.
const statusHtml = read('status/index.html');
check('Status lists XR-Ledger', /\["ledger",\s+"XR-Ledger"\]/.test(status) && statusHtml.includes('XR-Ledger'));
check('Status rows fold while operational', /det\.open = status !== "active"/.test(status));
check('Status has no per-service banner blocks', !/id="overall-sentinel"/.test(statusHtml));

check('one price noun: per call', ['sentinel','telemetry','pulse','trust'].every(p => !/\$0\.10 per (scan|snapshot|query)/.test(read(p + '/index.html'))));
check('Tip copy has no internal accounting note', !read('tip/index.html').includes('operator accounting'));
// #54 added XR-Ledger to Status but the CSP blocked the fetch, so it read
// "Unknown" live. Every host Status checks must be in connect-src.
const csp = (read('_headers').match(/connect-src[^;]*/) || [''])[0];
const hosts = [...status.matchAll(/\["([a-z]+)",\s+"XR-/g)].map(m => `https://${m[1]}.xrpl-utilities.io`);
check('Status checks 7 services', hosts.length === 7);
check('CSP allows every host Status checks', hosts.every(h => csp.split(/\s+/).includes(h)));
// Footer polish: headings skipped from h2 to h4, "Tip the maker" was the
// only coloured link, the trademark line carried seven tiny marks, and the
// columns stacked into 900 px on a phone.
for (const p of ['index.html', 'status/index.html', 'flows/index.html', 'trust/index.html']) {
  const ft = read(p).split('<footer')[1] || '';
  check(`${p}: footer headings are h2`, !/<h4/.test(ft) && /<h2[^>]*>Products<\/h2>/.test(ft));
  check(`${p}: Tip link styled like the others`, /href="\/tip\/"\s+class="text-muted/.test(ft));
  check(`${p}: trademark line has no marks`, !/<sup[^>]*>&trade;<\/sup>[^<]*(?:<sup[^>]*>&trade;<\/sup>[^<]*)*are trademarks/.test(ft) && /grid-cols-2 gap-x-6/.test(ft));
}
// Code blocks scroll sideways, so each scroll box takes keyboard focus.
for (const p of ['index.html', 'pricing/index.html', 'pulse/index.html', 'trust/index.html', 'telemetry/index.html']) {
  const html = read(p);
  const boxes = [...html.matchAll(/<(?:div|pre)\b[^>]*overflow-x-auto[^>]*>(?=\s*(?:<div[^>]*>[^<]*<\/div>\s*)?<pre|[^<]*)/g)].filter(m => /<pre/.test(html.slice(m.index, m.index + 400)));
  check(`${p}: code scroll boxes are focusable`, boxes.length > 0 && boxes.every(m => /tabindex="0"/.test(m[0])));
}
// Flows loaded d3 and topojson (about 300 KB) on every visit for a map far
// down the page; they now load when the map nears the screen, with SRI.
const flowsHtml = read('flows/index.html'), flowsJs = read('assets/pages/flows.js');
check('Flows head does not load d3 or topojson', !/<script[^>]*(d3@|topojson-client@)/.test(flowsHtml));
check('Flows loads map libraries lazily with SRI', /IntersectionObserver/.test(flowsJs) && (flowsJs.match(/'sha384-[A-Za-z0-9+\/=]+'/g) || []).length === 2 && /s\.integrity = sri/.test(flowsJs));
check('Flows AUM chart label matches its bars', flowsHtml.includes('Stacked bar chart of net assets'));
check('utility page titles share one size', ['pricing', 'tip', 'status', 'contact', 'terms'].every(p => /<h1 class="text-4xl md:text-5xl font-bold tracking-tight/.test(read(p + '/index.html'))));
// Trust activity rows quoted full addresses that broke mid-address on phones.
const trustJs = read('assets/pages/trust-2.js');
check('Trust activity shortens addresses', (trustJs.match(/= shortAddrs\(esc\(e\.(title|brief)\)\);/g) || []).length === 2);
// One number style for headline figures: billions to two places, millions
// to one. The same RLUSD supply read 993.72M on Pulse and $993.7M on
// Lineage; settled volume read $316.17B on home and $316.3B on Telemetry.
for (const f of ['home-2', 'pulse', 'lineage', 'telemetry', 'trust-2', 'flows']) {
  const js = read('assets/pages/' + f + '.js');
  check(`${f}.js: millions to one place, billions to two`, !/(1e6|1_000_000)\)\.toFixed\(2\)/.test(js) && !/(1e9|1_000_000_000)\)\.toFixed\(1\)/.test(js));
}
// Logos shown at 36 to 64 px kept their wordmark, which shrank to specks.
// Small slots use the icon-only marks cut from the same artwork.
{
  const pages = fs.readdirSync(repo, { recursive: true }).filter(f => f.endsWith('.html') && !f.includes('node_modules'));
  const old = pages.filter(f => /<img src="\/assets\/img\/(xr-[a-z]+-128|logo-96)\.webp"/.test(read(f)));
  check('small logo slots use icon-only marks', old.length === 0, old.join(', '));
  check('every mark file exists', [...new Set(pages.flatMap(f => [...read(f).matchAll(/\/assets\/img\/([a-z-]+-mark-128\.webp)/g)].map(m => m[1])))].every(n => fs.existsSync(path.join(repo, 'assets/img', n))));
}
check('Flows map legend shows dollar values', /id="xb-legend-mid"/.test(read('flows/index.html')) && /fmtUsdCompact\(legend\[k\]\)/.test(read('assets/pages/flows.js')));
check('Telemetry formats numbers and dates in one locale', !/toLocale(String|DateString)\((undefined)?[,)]/.test(read('assets/pages/telemetry.js')));
// 2026-10-30: four Sentinel showcase wallets had been quiet longer than
// the 90-day scan window and came back "Inactive". Every quick button must
// point at a real entry, and the quiet ones stay out. (A weekly check in
// XR-Sentinel, demo-wallet-watch, catches the next one that goes quiet.)
{
  const sjs = read('assets/pages/sentinel.js'), shtml = read('sentinel/index.html');
  const keys = Object.keys(Function('return ' + sjs.match(/const SAMPLE_ADDRESSES = (\{[\s\S]*?\});/)[1])());
  const btns = [...shtml.matchAll(/data-sample="([a-z]+)"/g)].map(m => m[1]);
  check('Sentinel quick buttons match the sample list', btns.length === keys.length && btns.every(b => keys.includes(b)));
  const quiet = ['rKontEGtDju5MCEJCwtrvTWQQqVAw5juXe', 'rnXNUqF8LuXyUdfLdezftTeEUw2UFSLw5i', 'rKCu4CucpepQ6N89c8T5GuX2jkxzCST18Q', 'rGKMDUdmquUCvoXxhcJSttnVnr2NYc9fYi'];
  check('quiet showcase wallets stay out', quiet.every(a => !sjs.includes(a) && !read('sentinel/bulk/index.html').includes(a)));
}
// 2026-10-30: the permissioned card read $0 / 0 for the last 24h while the
// venue had 273 trades over 30 days. It now opens on the first window with
// any activity and has a 24h / 7d / 30d switch.
{
  const tjs = read('assets/pages/telemetry.js');
  check('Telemetry permissioned card has a window switch', (read('telemetry/index.html').match(/data-perm-window="(24h|7d|30d)"/g) || []).length === 3);
  check('Telemetry permissioned card reads no fixed 24h field', !/d\.(permissioned_share_24h_pct|volume_24h_permissioned|permissioned_dex_24h)/.test(tjs));
  const src = tjs.match(/const PERM_WINDOWS[\s\S]*?\nfunction firstActiveWindow[\s\S]*?\n\}/)[0];
  const pick = Function(src + '; return firstActiveWindow;')();
  const z = { permissioned_dex_24h_fill_count: 0, permissioned_dex_7d_fill_count: 0, permissioned_dex_30d_fill_count: 273 };
  check('permissioned card opens on the first active window', pick(z) === '30d' && pick({ ...z, permissioned_dex_24h_fill_count: 2 }) === '24h' && pick({}) === '24h');
}
console.log(fails ? `${fails} FAILED` : 'review round 2: ok');
process.exit(fails ? 1 : 0);
