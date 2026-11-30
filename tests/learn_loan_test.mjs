// Lesson 7 "pay back a loan" try-it: runs learn.js against a tiny fake DOM and
// clicks through the paths a reader can take.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = fs.readFileSync(path.join(repo, 'assets/pages/learn.js'), 'utf8');
const html = fs.readFileSync(path.join(repo, 'tools/learn/widgets/loan-life.html'), 'utf8');
let fails = 0;
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra));
  if (!cond) fails++;
}

const roles = [...html.matchAll(/data-role="([a-z]+)"/g)].map((m) => m[1]);
function mk() {
  const n = { textContent: '', className: '', hidden: false, style: {}, handlers: {}, disabled: false,
    addEventListener(t, f) { this.handlers[t] = f; }, setAttribute() {}, getAttribute() { return null; } };
  return n;
}
const nodes = Object.fromEntries(roles.map((r) => [r, mk()]));
const root = { getAttribute: (a) => (a === 'data-widget' ? 'loan-life' : null), querySelector: (sel) => nodes[(/data-role="([a-z]+)"/.exec(sel) || [])[1]] || null, querySelectorAll: () => [] };
const document = { querySelectorAll: (sel) => (sel === '[data-widget]' ? [root] : []) };
vm.runInNewContext(js, { document, window: {}, console, setTimeout, clearTimeout, TextEncoder, Math, Number, String, Array, Object, Date, crypto: {} });
const click = (r) => nodes[r].handlers.click();
const num = (r) => Number(nodes[r].textContent.replace(/,/g, ''));
const shown = (r) => !nodes[r].hidden;

check('starts on schedule with 1,200 owed', nodes.status.textContent === 'On schedule' && num('owed') === 1200);
check('monthly payment is 105.50', nodes.due.textContent === '105.50');
for (let i = 0; i < 12; i++) click('pay');
check('12 on-time payments pay it off', nodes.status.textContent === 'Paid off' && num('owed') === 0 && nodes.count.textContent === '12 of 12');
check('interest on the whole loan is about 66', Math.abs(num('interest') - 66) < 0.1, nodes.interest.textContent);
check('no payment buttons after payoff', !shown('pay') && !shown('skip') && !shown('late') && !shown('default'));

click('reset');
click('pay'); const owedAfter1 = num('owed');
check('first payment is mostly loan, 10 interest', num('interest') === 10 && owedAfter1 === 1104.5, nodes.owed.textContent);
click('skip');
check('missing a payment makes it past due', nodes.status.textContent === 'Past due' && shown('late') && !shown('pay'));
check('default is not offered inside the grace period', !shown('default'));
check('late payment adds the 5 fee to what is due', nodes.due.textContent === '110.50');
click('impair');
check('broker can flag a past-due loan', nodes.status.textContent === 'Impaired');
click('late');
check('paying late clears the flag and goes back on schedule', nodes.status.textContent === 'On schedule' && /flag comes off/.test(nodes.msg.textContent));

click('skip'); click('wait');
check('after the grace period the broker may default', shown('default'));
const owedAtDefault = num('owed');
click('default');
check('default writes off what is still owed', nodes.status.textContent === 'In default' && num('owed') === owedAtDefault && /never coming back/.test(nodes.msg.textContent));
check('nothing left to do after default but start over', !shown('late') && !shown('wait') && !shown('default') && shown('reset'));

click('reset'); click('early');
check('paying off early charges the 1% fee and ends the loan', nodes.status.textContent === 'Paid off' && /12\.00 early payoff fee/.test(nodes.msg.textContent));

// ---- the other lesson 7 widgets ----------------------------------------------
function mount(file, widget) {
  const h = fs.readFileSync(path.join(repo, 'tools/learn/widgets/' + file), 'utf8');
  const made = [];
  const node = (extra = {}) => ({ textContent: '', className: '', hidden: false, style: {}, handlers: {}, attrs: {}, value: '', children: [],
    addEventListener(t, f) { this.handlers[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
    appendChild(c) { this.children.push(c); return c; }, ...extra });
  const byRole = Object.fromEntries([...h.matchAll(/data-role="([a-z]+)"/g)].map((m) => [m[1], node()]));
  const byId = Object.fromEntries([...h.matchAll(/<input id="([a-z-]+)"[^>]*value="(-?\d+)"/g)].map((m) => [m[1], node({ value: m[2] })]));
  const rows = [...h.matchAll(/data-row/g)].map(() => node());
  const firstRange = Object.values(byId)[0];
  const root = { getAttribute: (a) => (a === 'data-widget' ? widget : null), setAttribute() {},
    querySelector: (sel) => { const r = /data-role="([a-z]+)"/.exec(sel); if (r) return byRole[r[1]] || null; if (sel[0] === '#') return byId[sel.slice(1)] || null; if (sel.includes('range')) return firstRange || null; return null; },
    querySelectorAll: (sel) => (sel === '[data-row]' ? rows : []) };
  const doc = { querySelectorAll: (sel) => (sel === '[data-widget]' ? [root] : []), createElement: () => { const n = node(); made.push(n); return n; } };
  vm.runInNewContext(js, { document: doc, window: {}, console, setTimeout, clearTimeout, TextEncoder, Math, Number, String, Array, Object, Date, crypto: {} });
  return { r: byRole, id: byId, rows, made };
}

{
  const { r, rows } = mount('loan-sign.html', 'loan-sign');
  check('sign: terms start hidden', rows.every((x) => x.className === ''));
  r.next.handlers.click();
  check('sign: terms appear', rows.every((x) => x.className === 'on'));
  r.next.handlers.click();
  check('sign: broker signs first, borrower not yet', r.sigb.textContent === 'Signed' && r.sigr.textContent === 'not signed' && !r.one.hidden);
  r.one.handlers.click();
  check('sign: one signature is refused and no money moves', /refused/.test(r.ledger.textContent) && r.bor.textContent === '0');
  r.next.handlers.click(); r.next.handlers.click();
  check('sign: both signatures, ledger accepts, money moves', /accepted/.test(r.ledger.textContent) && r.bor.textContent === '1,200' && r.vault.textContent === '98,800' && r.next.hidden);
}
{
  const { r, id, made } = mount('loan-split.html', 'loan-split');
  const n = (x) => Number(x.textContent.replace(/,/g, ''));
  check('split: first payment parts add up to 105.50', Math.abs(n(r.prin) + n(r.dep) + n(r.brk) - 105.5) < 0.011, [r.prin.textContent, r.dep.textContent, r.brk.textContent].join(' '));
  check('split: broker gets 10% of the interest', n(r.brk) === 1 && n(r.dep) === 9);
  const colsMade = made.filter((x) => x.type === 'button');
  check('split: draws a column per payment', colsMade.length === 12);
  const h = (c) => c.children.reduce((a, x) => a + parseFloat(x.style.height), 0);
  check('split: interest columns shrink from first to last', h(colsMade[0]) > 99 && h(colsMade[11]) < h(colsMade[0]) / 5);
  id['lsp-month'].value = '12'; id['lsp-month'].handlers.input();
  check('split: last payment is almost all loan', n(r.prin) > 100 && n(r.dep) + n(r.brk) < 1);
}
{
  const { r, id } = mount('loan-yield.html', 'loan-yield');
  check('yield: 1,000 at 10%, 80% lent, 10% cut earns 72 (7.2%)', r.earn.textContent === '72' && r.pct.textContent === '7.2%');
  id['ly-lent'].value = '0'; id['ly-lent'].handlers.input();
  check('yield: nothing lent, nothing earned', r.earn.textContent === '0' && /Nothing is lent out/.test(r.note.textContent));
  id['ly-lent'].value = '100'; id['ly-cut'].value = '0'; id['ly-dep'].value = '10000'; id['ly-dep'].handlers.input();
  check('yield: all lent, no cut, 10,000 earns 1,000', r.earn.textContent === '1,000' && r.pct.textContent === '10.0%');
}
{
  const { r, id } = mount('loan-clock.html', 'loan-clock');
  const at = (d) => { id['lc-day'].value = String(d); id['lc-day'].handlers.input(); };
  check('clock: before the due date, no fee and no default', r.fee.textContent === 'No' && r.dflt.textContent === 'No');
  at(5);
  check('clock: inside the grace period, late fee but no default', r.fee.textContent === 'Yes' && r.dflt.textContent === 'No' && r.pay.textContent === 'Yes');
  at(15);
  check('clock: last day of grace still no default', r.dflt.textContent === 'No');
  at(16);
  check('clock: after the grace period the broker may default', r.dflt.textContent === 'Yes' && r.pay.textContent === 'Yes, until default');
}

if (fails) { console.error(`${fails} loan try-it check(s) failed`); process.exit(1); }
console.log('loan try-it checks passed');
