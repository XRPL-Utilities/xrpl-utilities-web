// Lesson 8 (Confidential Transfers) try-its: runs learn.js against a tiny fake
// DOM and clicks through what a reader can do. Guards the facts the widgets
// teach: who can read what, the three proof checks, and the inbox step.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = fs.readFileSync(path.join(repo, 'assets/pages/learn.js'), 'utf8');
let fails = 0;
function check(name, cond, extra = '') {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : '  ' + extra));
  if (!cond) fails++;
}

// Timers run at once so the staged proof checks finish inside the test.
const now = (f) => { f(); return 0; };
function node(extra = {}) {
  return { textContent: '', className: '', hidden: false, disabled: false, checked: false, value: '', style: {}, handlers: {}, attrs: {},
    classList: { add() {}, remove() {}, toggle() {} }, offsetWidth: 1,
    addEventListener(t, f) { this.handlers[t] = f; }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k] ?? null; },
    querySelector() { return this._b || null; }, ...extra };
}
function mount(file, widget) {
  const h = fs.readFileSync(path.join(repo, 'tools/learn/widgets/' + file), 'utf8');
  const byRole = Object.fromEntries([...h.matchAll(/data-role="([a-z]+)"/g)].map((m) => [m[1], node()]));
  const kinds = [...h.matchAll(/data-kind="([a-z]+)"/g)].map((m) => node({ attrs: { 'data-kind': m[1] } }));
  const whos = [...h.matchAll(/data-who="([a-z]+)"/g)].map((m) => node({ attrs: { 'data-who': m[1] } }));
  const checks = [...h.matchAll(/data-check\b/g)].map(() => { const n = node(); n._b = node(); return n; });
  const range = node({ value: (h.match(/type="range"[^>]*value="(-?\d+)"/) || [])[1] || '' });
  const root = { getAttribute: (a) => (a === 'data-widget' ? widget : null),
    querySelector: (sel) => { const r = /data-role="([a-z]+)"/.exec(sel); if (r) return byRole[r[1]] || null; if (sel.includes('range')) return range; return null; },
    querySelectorAll: (sel) => (sel === '[data-kind]' ? kinds : sel === '[data-who]' ? whos : sel === '[data-check]' ? checks : []) };
  const doc = { querySelectorAll: (sel) => (sel === '[data-widget]' ? [root] : []), createElement: () => node(), createTextNode: (t) => ({ t }) };
  vm.runInNewContext(js, { document: doc, window: {}, console, setTimeout: now, clearTimeout() {}, TextEncoder, Math, Number, String, Array, Object, Date, crypto: {} });
  return { r: byRole, kinds, whos, checks, range };
}
const locked = (n) => n.className === 'locked' && /^[0-9A-F]{4} [0-9A-F]{4} [0-9A-F]{4}$/.test(n.textContent);
const open = (n, v) => n.className === '' && n.textContent === v;

{
  const { r, kinds, whos } = mount('ct-eyes.html', 'ct-eyes');
  const pick = (list, v) => list.find((b) => b.getAttribute('data-who') === v || b.getAttribute('data-kind') === v).handlers.click();
  check('eyes: a stranger sees no amount and no balances', locked(r.amt) && locked(r.ab) && locked(r.bb), r.amt.textContent);
  pick(whos, 'alice');
  check('eyes: Alice reads the amount and her own balance, not Bob\'s', open(r.amt, '250.00') && open(r.ab, '750.00') && locked(r.bb));
  pick(whos, 'bob');
  check('eyes: Bob reads the amount and his own balance, not Alice\'s', open(r.amt, '250.00') && locked(r.ab) && open(r.bb, '1,250.00'));
  pick(whos, 'issuer');
  check('eyes: the token maker reads everything', open(r.amt, '250.00') && open(r.ab, '750.00') && open(r.bb, '1,250.00'));
  pick(whos, 'auditor');
  check('eyes: an auditor reads everything and is called optional', open(r.bb, '1,250.00') && /optional/.test(r.msg.textContent));
  pick(whos, 'stranger'); pick(kinds, 'public');
  check('eyes: a regular token shows everything to a stranger', open(r.amt, '250.00') && open(r.ab, '750.00') && open(r.bb, '1,250.00'));
}

{
  const { r, checks, range } = mount('ct-proof.html', 'ct-proof');
  const res = () => checks.map((c) => c._b.textContent).join(',');
  const send = () => r.send.handlers.click();
  check('proof: three checks', checks.length === 3);
  send();
  check('proof: an honest 100 passes and leaves 200', res() === 'Passed,Passed,Passed' && r.bal.textContent === '200' && /Accepted/.test(r.msg.textContent), res());
  range.value = '400'; range.handlers.input(); send();
  check('proof: more than the balance fails the first check', res() === 'Failed,Passed,Passed' && /Refused/.test(r.msg.textContent) && r.bal.textContent === '200', res());
  range.value = '-50'; range.handlers.input(); send();
  check('proof: a negative amount fails the second check', res() === 'Passed,Failed,Passed' && /below zero/.test(r.msg.textContent), res());
  range.value = '50'; r.lie.checked = true; r.lie.handlers.change(); send();
  check('proof: a mismatched copy fails the third check', res() === 'Passed,Passed,Failed' && /different number/.test(r.msg.textContent), res());
  check('proof: the servers see a scrambled code, never the number', /^[0-9A-F]{4}( [0-9A-F]{4}){3}$/.test(r.blob.textContent));
  r.reset.handlers.click();
  check('proof: start over puts the balance back', r.bal.textContent === '300' && r.lie.checked === false);
}

{
  const { r } = mount('ct-trip.html', 'ct-trip');
  const next = () => r.next.handlers.click();
  next();
  check('trip: moving in is public and counts toward the private total', /moved 300 tokens into private/.test(r.seen.textContent) && r.total.textContent === '300' && r.apub.textContent === '200');
  next();
  check('trip: Bob sets up by moving in zero', /zero tokens/.test(r.msg.textContent) && r.bpriv.textContent === '0');
  next();
  check('trip: a private payment lands in the inbox and the amount is locked', r.binbox.textContent === '120' && r.bpriv.textContent === '0' && /Amount: locked/.test(r.seen.textContent) && !r.try.hidden);
  r.try.handlers.click();
  check('trip: spending straight from the inbox is refused', /Refused/.test(r.msg.textContent) && /bad/.test(r.msg.className));
  next();
  check('trip: merging moves the inbox into the balance', r.binbox.textContent === '0' && r.bpriv.textContent === '120' && r.try.hidden);
  next();
  check('trip: moving out is public and the total drops', /moved 50 tokens out/.test(r.seen.textContent) && r.total.textContent === '250' && r.bpub.textContent === '50' && r.next.hidden);
  r.reset.handlers.click();
  check('trip: start over goes back to the first step', r.apub.textContent === '500' && r.total.textContent === '0');
}

{
  check('live box asks for the ConfidentialTransfer and DynamicMPT votes', /\['ConfidentialTransfer', 'Confidential Transfers', 'XLS-96'\]/.test(js) && /\['DynamicMPT',[^\]]*'XLS-94'\]/.test(js));
  const md = fs.readFileSync(path.join(repo, 'tools/learn/lessons/confidential-transfers.md'), 'utf8');
  check('lesson names no company', !/\bRipple\b|\bXRPL Labs\b|\bCircle\b/.test(md));
}

if (fails) { console.error(`\n${fails} confidential transfer check(s) failed`); process.exit(1); }
console.log('\nconfidential transfer try-it checks passed');
