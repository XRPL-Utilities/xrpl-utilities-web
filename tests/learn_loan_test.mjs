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

if (fails) { console.error(`${fails} loan try-it check(s) failed`); process.exit(1); }
console.log('loan try-it checks passed');
