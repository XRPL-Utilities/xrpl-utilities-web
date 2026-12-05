// Hands-on pieces for the /learn/ lessons. Each widget is found by its
// data-widget attribute, so a page only runs the ones it carries. Everything
// is written with textContent, never as an HTML string.
(function () {
  'use strict';

  // ---- fingerprints (SHA-512Half, as the XRP Ledger uses) -------------------
  async function sha512Half(text) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-512', bytes);
    return Array.from(new Uint8Array(digest).slice(0, 32), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const short = (h) => (h ? h.slice(0, 6) + '...' + h.slice(-4) : '');

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  // ---- try it: change an old page ------------------------------------------
  function tamper(root) {
    const input = root.querySelector('#tamper-amount');
    const fp1 = root.querySelector('[data-role="fp1"]');
    const prev2 = root.querySelector('[data-role="prev2"]');
    const prev3 = root.querySelector('[data-role="prev3"]');
    const check2 = root.querySelector('[data-role="check2"]');
    const reset = root.querySelector('[data-role="reset"]');
    const page2 = root.querySelector('[data-page="2"]');
    const START = '25';
    const page1Text = (amt) => 'Page 1|Alice pays Bob ' + amt + ' XRP|prev:none';
    let agreed = null;

    async function seal() {
      const h1 = await sha512Half(page1Text(START));
      const h2 = await sha512Half('Page 2|Bob pays Carol 10 XRP|prev:' + h1);
      agreed = h1;
      prev2.textContent = short(h1);
      prev3.textContent = short(h2);
      await update();
    }
    async function update() {
      const raw = String(input.value).replace(/[^0-9]/g, '').slice(0, 7) || '0';
      const h = await sha512Half(page1Text(raw));
      fp1.textContent = short(h);
      const ok = h === agreed;
      page2.classList.toggle('broken', !ok);
      check2.textContent = ok
        ? 'Matches page 1. The chain holds.'
        : 'Doesn’t match page 1 anymore. Every copy of the ledger would spot this and reject it.';
      reset.hidden = ok;
    }
    input.addEventListener('input', update);
    reset.addEventListener('click', () => { input.value = START; update(); input.focus(); });
    if (!window.crypto || !crypto.subtle) {
      check2.textContent = 'Your browser blocked the fingerprint maker, so this demo cannot run here.';
      input.disabled = true;
      return;
    }
    seal();
  }

  // ---- the XRP Ledger right now ---------------------------------------------
  // Shows the newest three pages in a row and how each one names the
  // fingerprint of the page before it. Refreshes while the tab is visible and
  // stops after a few minutes so an idle tab does not keep calling.
  function liveChain(root) {
    const status = root.querySelector('[data-role="status"]');
    const list = root.querySelector('[data-role="chain"]');
    const URL_LEDGERS = 'https://api.xrpscan.com/api/v1/ledgers';
    const PAUSE_MS = 8000;
    const STOP_AFTER_MS = 5 * 60 * 1000;
    let started = Date.now();
    let timer = null;
    const refresh = root.querySelector('[data-role="refresh"]');
    const HEX64 = /^[0-9A-F]{64}$/;

    function pickRun(ledgers) {
      // Three pages in a row whose parent links check out.
      for (let i = 0; i + 2 < ledgers.length; i++) {
        const a = ledgers[i], b = ledgers[i + 1], c = ledgers[i + 2];
        if (a.ledger_index - b.ledger_index === 1 && b.ledger_index - c.ledger_index === 1
          && a.parent_hash === b.ledger_hash && b.parent_hash === c.ledger_hash) return [a, b, c];
      }
      return null;
    }
    function valid(l) {
      return l && Number.isInteger(l.ledger_index) && l.ledger_index > 0
        && HEX64.test(l.ledger_hash) && HEX64.test(l.parent_hash)
        && Number.isInteger(l.tx_count) && l.tx_count >= 0 && l.tx_count < 100000;
    }
    function render(run) {
      list.textContent = '';
      run.forEach((l, i) => {
        const li = el('li', 'page' + (i === 0 ? ' newest' : ''));
        const a = el('a', 'page-num', 'Page ' + l.ledger_index.toLocaleString('en-US'));
        a.href = 'https://livenet.xrpl.org/ledgers/' + l.ledger_index;
        a.rel = 'noopener';
        li.appendChild(a);
        // Close times are rounded on the ledger itself, so they are left out
        // here: they would make neighbouring pages look seconds apart or tied.
        li.appendChild(el('span', 'tx', (i === 0 ? 'Newest page. ' : '') + l.tx_count.toLocaleString('en-US') + ' transactions'));
        const fp = el('span', 'fp', 'Fingerprint ');
        fp.appendChild(el('code', null, short(l.ledger_hash)));
        li.appendChild(fp);
        const prev = el('span', 'fp prev', 'Page before had ');
        prev.appendChild(el('code', null, short(l.parent_hash)));
        li.appendChild(prev);
        list.appendChild(li);
      });
      status.textContent = 'Live. New pages keep arriving while this tab is open.';
    }
    let busy = false;
    async function tick() {
      timer = null;
      if (document.hidden || busy) return;
      busy = true;
      try {
        const r = await fetch(URL_LEDGERS, { headers: { accept: 'application/json' } });
        if (!r.ok) throw new Error('status ' + r.status);
        const body = await r.json();
        const ledgers = Array.isArray(body && body.ledgers) ? body.ledgers.filter(valid) : [];
        const run = pickRun(ledgers);
        if (run) render(run);
        else if (!list.children.length) status.textContent = 'Waiting for three pages in a row...';
      } catch (e) {
        status.textContent = list.children.length
          ? 'Couldn’t reach the live ledger just now. These are the last pages we got.'
          : 'Couldn’t reach the live ledger just now. You can still watch it at livenet.xrpl.org.';
      }
      busy = false;
      if (timer) clearTimeout(timer);
      if (Date.now() - started < STOP_AFTER_MS) timer = setTimeout(tick, PAUSE_MS);
      else status.textContent = 'Paused. Press "Show the newest pages" to start again.';
    }
    // The button restarts the clock and fetches straight away.
    if (refresh) refresh.addEventListener('click', () => {
      if (busy) return;
      if (timer) { clearTimeout(timer); timer = null; }
      started = Date.now();
      status.textContent = 'Loading the latest pages...';
      tick();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !timer && Date.now() - started < STOP_AFTER_MS) tick();
    });
    tick();
  }

  // ---- the ten-minute race --------------------------------------------------
  // Ten minutes played back in fifteen seconds. The XRP Ledger takes about
  // four seconds a page (so about 150 in ten minutes) and Bitcoin about ten
  // minutes a block. Starts when the figure scrolls into view. Without JavaScript, or
  // with reduced motion, the finished picture shows.
  function race(root) {
    const squares = Array.from(root.querySelectorAll('[data-role="grid"] rect'));
    const btc = root.querySelector('[data-role="btc"]');
    const btcCount = root.querySelector('[data-role="btc-count"]');
    const mine = root.querySelector('[data-role="mine"]');
    const guess = root.querySelector('[data-role="guess"]');
    let lastGuess = 0;
    // A made-up guess, just to show the work. Real miners make far more guesses than this.
    const hex = () => Math.floor(Math.random() * 0x1000000).toString(16).toUpperCase().padStart(6, '0');
    const xrplCount = root.querySelector('[data-role="xrpl-count"]');
    const clock = root.querySelector('[data-role="clock"]');
    const replay = root.querySelector('[data-role="replay"]');
    const PLAY_MS = 15000;
    const REAL_S = 600;
    let raf = null;
    const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
    function draw(t) {
      const s = Math.min(REAL_S, t * REAL_S);
      const pages = Math.min(squares.length, Math.floor((s / REAL_S) * squares.length));
      squares.forEach((q, i) => q.classList.toggle('off', i >= pages));
      const blockIn = s >= REAL_S;
      btc.classList.toggle('off', !blockIn);
      mine.classList.toggle('off', blockIn);
      btcCount.textContent = blockIn ? '1 block. One guess finally fit.' : 'Mining. Trying guess after guess...';
      if (blockIn) guess.textContent = '';
      else if (performance.now() - lastGuess > 90) { lastGuess = performance.now(); guess.textContent = 'Guess ' + hex() + '... no good'; }
      xrplCount.textContent = pages + (pages === 1 ? ' page' : ' pages');
      clock.textContent = fmt(s);
    }
    function play() {
      if (raf) cancelAnimationFrame(raf);
      replay.disabled = true;
      const t0 = performance.now();
      const step = (now) => {
        const t = (now - t0) / PLAY_MS;
        draw(t);
        if (t < 1) raf = requestAnimationFrame(step);
        else { raf = null; replay.disabled = false; }
      };
      raf = requestAnimationFrame(step);
    }
    replay.addEventListener('click', play);
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    draw(0);
    if (!('IntersectionObserver' in window)) { play(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.5 });
    io.observe(root);
  }

  // ---- validators voting a page in ------------------------------------------
  // 35 validators, as on the recommended lists, and the 80% bar (28 of 35).
  // The slider takes some offline or makes them cheat. Closing a page shows
  // the honest ones agreeing one at a time, then what the rules do next.
  function vote(root) {
    const dots = Array.from(root.querySelectorAll('[data-role="grid"] circle'));
    const range = root.querySelector('#vote-bad');
    const badCount = root.querySelector('[data-role="bad-count"]');
    const bar = root.querySelector('[data-role="bar"]');
    const meter = bar.parentNode;
    const status = root.querySelector('[data-role="status"]');
    const go = root.querySelector('[data-role="go"]');
    const TOTAL = dots.length;
    const NEED = Math.ceil(TOTAL * 0.8);
    const STEP_MS = 45;
    const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A fixed shuffle, so the same validators go bad each time.
    const order = dots.map((_, i) => i);
    let seed = 7;
    for (let i = order.length - 1; i > 0; i--) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      const j = seed % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    let timer = null;

    function bad() { return Math.max(0, Math.min(TOTAL, parseInt(range.value, 10) || 0)); }
    function setStatus(text, cls) { status.textContent = text; status.className = 'vote-status ' + cls; }
    function reset() {
      if (timer) { clearInterval(timer); timer = null; }
      const n = bad();
      badCount.textContent = String(n);
      const badSet = new Set(order.slice(0, n));
      dots.forEach((d, i) => { d.classList.toggle('bad', badSet.has(i)); d.classList.remove('yes'); });
      bar.style.width = '0%';
      meter.classList.remove('red');
      setStatus('Press "Close a page" to see what happens.', '');
      return badSet;
    }
    function finish(n) {
      const good = TOTAL - n;
      if (n >= NEED) {
        meter.classList.add('red');
        bar.style.width = (n / TOTAL * 100) + '%';
        setStatus('If all ' + n + ' of these were cheating together, they would reach ' + NEED + ' on their own. Only then could a bad page get through. It would take that many validators, run by different groups, all cheating the same way.', 'bad');
      } else if (good >= NEED) {
        setStatus(good + ' of ' + TOTAL + ' agree. That clears ' + NEED + ', so the page is locked in.', 'ok');
      } else {
        setStatus('Only ' + good + ' of ' + TOTAL + ' agree, short of ' + NEED + '. The network pauses instead of guessing. Nothing wrong gets written, and it picks back up when enough validators return.', 'stuck');
      }
      go.disabled = false;
    }
    function play() {
      const badSet = reset();
      const n = badSet.size;
      const honest = order.filter((i) => !badSet.has(i)).reverse();
      go.disabled = true;
      if (still) {
        honest.forEach((i) => dots[i].classList.add('yes'));
        bar.style.width = (honest.length / TOTAL * 100) + '%';
        finish(n);
        return;
      }
      let k = 0;
      setStatus('Comparing notes...', '');
      timer = setInterval(() => {
        if (k < honest.length) {
          dots[honest[k]].classList.add('yes');
          k++;
          bar.style.width = (k / TOTAL * 100) + '%';
        } else {
          clearInterval(timer); timer = null;
          finish(n);
        }
      }, STEP_MS);
    }
    range.addEventListener('input', () => { reset(); go.disabled = false; });
    go.addEventListener('click', play);
    reset();
    if (!('IntersectionObserver' in window)) { play(); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { io.disconnect(); play(); }
    }, { threshold: 0.4 });
    io.observe(root);
  }

  // ---- try it: the account reserve --------------------------------------------
  // Mainnet figures on xrpl.org (Reserves page): 1 XRP base, 0.2 XRP per item.
  function reserve(root) {
    const BASE = 1, ITEM = 0.2, MAX = 10;
    const counts = { token: 0, offer: 0, escrow: 0 };
    const total = root.querySelector('[data-role="total"]');
    const bar = root.querySelector('[data-role="bar"]');
    const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
    function draw() {
      const items = counts.token + counts.offer + counts.escrow;
      const locked = Math.round((BASE + items * ITEM) * 10) / 10;
      Object.keys(counts).forEach((k) => {
        root.querySelector('[data-count="' + k + '"]').textContent = String(counts[k]);
        root.querySelectorAll('[data-item="' + k + '"]').forEach((b) => {
          b.disabled = b.getAttribute('data-step') === '1' ? counts[k] >= MAX : counts[k] <= 0;
        });
      });
      bar.style.width = (items * ITEM / (BASE + 3 * MAX * ITEM) * 100) + '%';
      total.textContent = items === 0
        ? 'Locked: 1 XRP. That\'s the base amount every account needs.'
        : 'Locked: ' + fmt(locked) + ' XRP. That\'s 1 XRP for the account plus 0.2 XRP for each of your ' + items + (items === 1 ? ' item.' : ' items.');
    }
    root.querySelectorAll('[data-item]').forEach((b) => {
      b.addEventListener('click', () => {
        const k = b.getAttribute('data-item');
        if (!(k in counts)) return;
        const next = counts[k] + (b.getAttribute('data-step') === '1' ? 1 : -1);
        counts[k] = Math.max(0, Math.min(MAX, next));
        draw();
      });
    });
    draw();
  }

  // ---- live: how much XRP is left ----------------------------------------------
  // Every ledger page carries total_coins in drops. The ledger began with
  // exactly 100 billion XRP, so 100 billion minus total_coins is what fees
  // have destroyed.
  function supply(root) {
    const status = root.querySelector('[data-role="status"]');
    const totalEl = root.querySelector('[data-role="total"]');
    const goneEl = root.querySelector('[data-role="gone"]');
    const sinceEl = root.querySelector('[data-role="since"]');
    const refresh = root.querySelector('[data-role="refresh"]');
    const URL_LEDGERS = 'https://api.xrpscan.com/api/v1/ledgers';
    const START_DROPS = 100000000000n * 1000000n;
    const PAUSE_MS = 10000;
    const STOP_AFTER_MS = 5 * 60 * 1000;
    let started = Date.now();
    let timer = null;
    let busy = false;
    let first = null;
    let lastIndex = 0;
    const xrp = (drops, digits) => {
      const whole = drops / 1000000n;
      const frac = Number(drops % 1000000n) / 1e6;
      const w = whole.toLocaleString('en-US');
      return digits ? w + frac.toFixed(digits).slice(1) : w;
    };
    // total_coins is past 2^53, so JSON.parse would round off its last
    // digits. The digits are read straight from the text instead. Each
    // ledger in the answer is a flat object, and only digits are captured.
    const LEDGER_RE = /\{[^{}]*?"ledger_index":\s*(\d{1,12})[^{}]*?"total_coins":\s*"?(\d{1,18})"?[^{}]*\}/g;
    function pick(text) {
      let best = null;
      for (const m of text.matchAll(LEDGER_RE)) {
        const idx = Number(m[1]);
        if (idx > 0 && (!best || idx > best.ledger_index)) best = { ledger_index: idx, total_coins: m[2] };
      }
      return best;
    }
    const card = root.querySelector('.sp-grid');
    async function tick(clicked) {
      timer = null;
      if (document.hidden || busy) return;
      busy = true;
      if (clicked) status.textContent = 'Checking the newest page...';
      try {
        const r = await fetch(URL_LEDGERS, { headers: { accept: 'application/json' } });
        if (!r.ok) throw new Error('status ' + r.status);
        const l = pick(await r.text());
        if (clicked && l && l.ledger_index === lastIndex) {
          // New pages close a few seconds apart, so a quick second
          // click usually finds the same one. Say so instead of looking stuck.
          status.textContent = 'Still page ' + l.ledger_index.toLocaleString('en-US') + '. New pages come a few seconds apart, so try again in a moment.';
        } else if (l && l.ledger_index >= lastIndex) {
          const left = BigInt(l.total_coins);
          if (left > 0n && left <= START_DROPS) {
            lastIndex = l.ledger_index;
            if (!first) first = left;
            totalEl.textContent = xrp(left, 0) + ' XRP';
            goneEl.textContent = xrp(START_DROPS - left, 0) + ' XRP';
            const since = first - left;
            sinceEl.textContent = since > 0n ? xrp(since, 6) + ' XRP (' + since.toLocaleString('en-US') + ' drops)' : 'Nothing yet. Give it a few seconds.';
            status.textContent = 'From page ' + l.ledger_index.toLocaleString('en-US') + '. Updates while this tab is open.';
            if (card) { card.classList.remove('fresh'); void card.offsetWidth; card.classList.add('fresh'); }
          }
        }
      } catch (e) {
        status.textContent = first
          ? 'Couldn’t reach the live ledger just now. These are the last numbers we got.'
          : 'Couldn’t reach the live ledger just now. Press "Check again" in a moment.';
      }
      busy = false;
      if (timer) clearTimeout(timer);
      if (Date.now() - started < STOP_AFTER_MS) timer = setTimeout(tick, PAUSE_MS);
      else status.textContent = 'Paused. Press "Check again" to start again.';
    }
    if (refresh) refresh.addEventListener('click', () => {
      started = Date.now();
      if (timer) { clearTimeout(timer); timer = null; }
      tick(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !timer && !busy && Date.now() - started < STOP_AFTER_MS) tick();
    });
    tick();
  }

  // ---- try it: say yes to a token (trust lines) ---------------------------------
  // Rules from xrpl.org Trust Line Tokens: no balance without a trust line,
  // and a payment can't push the balance past the holder's limit.
  // Guided: one button walks the steps in order so the story reads top to bottom.
  function trust(root) {
    const LIMIT = 1000;
    const empty = root.querySelector('[data-role="empty"]');
    const line = root.querySelector('[data-role="line"]');
    const nums = root.querySelector('[data-role="nums"]');
    const bar = root.querySelector('[data-role="bar"]');
    const msg = root.querySelector('[data-role="msg"]');
    const next = root.querySelector('[data-role="next"]');
    const reset = root.querySelector('[data-role="reset"]');
    const STEPS = [
      { btn: 'Step 1: Bob sends you 50 USD', run: (s) => (s.line ? null : ['Refused. You haven\'t said yes to this token, so the ledger sends it back to Bob.', 'bad']) },
      { btn: 'Step 2: Say yes, up to 1,000 USD', run: (s) => { s.line = true; return ['Done. Your wallet now has a spot for this token, up to 1,000 USD.', 'ok']; } },
      { btn: 'Step 3: Bob tries 50 USD again', run: (s) => { s.balance += 50; return ['Arrived. 50 USD from Example Bank is in your wallet.', 'ok']; } },
      { btn: 'Step 4: Bob sends you 2,000 USD', run: (s) => ['Refused. That would take you to ' + (s.balance + 2000).toLocaleString('en-US') + ' USD, over your 1,000 USD limit.', 'bad'] },
    ];
    let state;
    let step;
    function draw(text, cls) {
      line.hidden = !state.line;
      empty.hidden = state.line;
      nums.textContent = state.balance.toLocaleString('en-US') + ' of your 1,000 limit';
      bar.style.width = Math.min(100, (state.balance / LIMIT) * 100) + '%';
      msg.textContent = text;
      msg.className = 'tr-msg' + (cls ? ' ' + cls : '');
      if (step < STEPS.length) {
        next.hidden = false;
        next.textContent = STEPS[step].btn;
      } else {
        next.hidden = true;
      }
    }
    function start() {
      state = { line: false, balance: 0 };
      step = 0;
      draw('Press the button to start.', '');
    }
    next.addEventListener('click', () => {
      if (step >= STEPS.length) return;
      const out = STEPS[step].run(state) || ['', ''];
      step += 1;
      if (step === STEPS.length) out[0] += ' That\'s a trust line at work.';
      draw(out[0], out[1]);
    });
    reset.addEventListener('click', start);
    start();
  }

  // ---- try it: follow one dollar token through the issuer ------------------------
  function tokenLife(root) {
    const cells = {};
    root.querySelectorAll('[data-cell]').forEach((c) => { cells[c.getAttribute('data-cell')] = c; });
    const msg = root.querySelector('[data-role="msg"]');
    const next = root.querySelector('[data-role="next"]');
    const reset = root.querySelector('[data-role="reset"]');
    // Each state: where the dollar and the token are, the two counters, the message,
    // and the label for the button that moves to the following state.
    const STATES = [
      { cash: 'you-cash', tok: null, vault: 0, out: 0, msg: 'You have a real dollar. The issuer\'s vault is empty.', btn: 'Step 1: Hand the issuer your dollar' },
      { cash: 'vault', tok: null, vault: 1, out: 0, msg: 'The issuer puts your dollar in its vault, off the ledger.', btn: 'Step 2: The issuer sends you a token' },
      { cash: 'vault', tok: 'you-tok', vault: 1, out: 1, msg: 'You get one dollar token on the ledger. One dollar in, one token out.', btn: 'Step 3: Pay your friend with it' },
      { cash: 'vault', tok: 'friend-tok', vault: 1, out: 1, msg: 'The token moves to your friend in seconds. The dollar never left the vault.', btn: 'Step 4: Your friend cashes it in' },
      { cash: 'friend-cash', tok: null, vault: 0, out: 0, msg: 'Your friend hands the token back and gets the dollar. Both counts are back to zero.', btn: null },
    ];
    let i = 0;
    // Chips are cloned from <template> elements in the widget, so no markup is built here.
    function chip(kind) {
      const t = root.querySelector('template[data-tpl="' + kind + '"]');
      return t ? t.content.firstElementChild.cloneNode(true) : document.createTextNode('');
    }
    function draw(flash) {
      const st = STATES[i];
      ['you-cash', 'friend-cash', 'you-tok', 'friend-tok'].forEach((k) => { cells[k].textContent = ''; });
      const slot = cells.vault.querySelector('[data-slot="vault"]');
      if (slot) slot.textContent = '';
      if (st.cash !== 'vault') cells[st.cash].appendChild(chip('cash'));
      else if (slot) { const c = chip('cash'); const lbl = c.lastChild; if (lbl && lbl.nodeType === 3) c.removeChild(lbl); slot.appendChild(c); }
      if (st.tok) cells[st.tok].appendChild(chip('tok'));
      cells.vault.querySelector('b').textContent = st.vault === 1 ? '1 dollar' : '0 dollars';
      cells.out.querySelector('b').textContent = String(st.out);
      msg.textContent = st.msg;
      if (st.btn) { next.hidden = false; next.textContent = st.btn; } else { next.hidden = true; }
      if (flash) {
        root.querySelectorAll('.tl-cell').forEach((c) => {
          c.classList.remove('fresh');
          void c.offsetWidth;
        });
        flash.forEach((k) => cells[k] && cells[k].classList.add('fresh'));
      }
    }
    next.addEventListener('click', () => {
      if (i >= STATES.length - 1) return;
      const a = STATES[i];
      i += 1;
      const b = STATES[i];
      const changed = [a.cash, b.cash, a.tok, b.tok].filter(Boolean).map((k) => (k === 'vault' ? 'vault' : k));
      if (a.out !== b.out) changed.push('out');
      draw(changed);
    });
    reset.addEventListener('click', () => { i = 0; draw([]); });
    draw(null);
  }

  // ---- try it: vote a feature in (amendments) -----------------------------------
  // Rules from xrpl.org Amendments: 80% of trusted validators for two weeks,
  // and the two-week period restarts if support drops below 80%.
  // The story is a pretend run; MPTokensV1 (XLS-33) really switched on 2025-10-01.
  function amendVote(root) {
    const TOTAL = 35;
    const NEED = 28;
    const DAYS = 14;
    const STORY = [
      { yes: 20, days: 0, text: 'MPTs come out in a new server version, switched off. 20 of 35 validators say yes so far. It needs 28.' },
      { yes: 29, days: 0, cls: 'ok', text: 'More validators upgrade and say yes. 29 of 35 is over 80%, so the two-week clock starts.' },
      { yes: 29, days: 5, text: 'Five days go by and support holds. Day 5 of 14.' },
      { yes: 27, days: 0, cls: 'bad', text: 'Two validators change their minds. 27 is under 80%. The clock doesn’t pause. It goes back to day 0.' },
      { yes: 29, days: 0, text: 'A few days later they say yes again. Back over 80%, but the clock starts fresh from day 0.' },
      { yes: 29, days: 14, text: 'This time support holds for two full weeks. Day 14 of 14.' },
      { yes: 29, days: 14, on: true, cls: 'ok', text: 'MPTs switch on for every server, on the same page. The real vote ended that way on October 1, 2025.' },
    ];
    const NEXT = ['Next', 'Let five days pass', 'Two validators say no', 'They say yes again', 'Let two weeks pass', 'Switch it on'];
    const dotsEl = root.querySelector('[data-role="dots"]');
    const daysEl = root.querySelector('[data-role="days"]');
    const count = root.querySelector('[data-role="count"]');
    const daylbl = root.querySelector('[data-role="daylbl"]');
    const msg = root.querySelector('[data-role="msg"]');
    const minus = root.querySelector('[data-role="minus"]');
    const plus = root.querySelector('[data-role="plus"]');
    const next = root.querySelector('[data-role="next"]');
    const day = root.querySelector('[data-role="day"]');
    const tryBtn = root.querySelector('[data-role="try"]');
    const reset = root.querySelector('[data-role="reset"]');
    const cap = root.querySelector('[data-role="cap"]');
    const capStory = cap ? cap.textContent : '';
    const dots = [];
    const cells = [];
    for (let i = 0; i < TOTAL; i++) { const d = document.createElement('span'); dotsEl.appendChild(d); dots.push(d); }
    for (let i = 0; i < DAYS; i++) { const d = document.createElement('span'); daysEl.appendChild(d); cells.push(d); }
    let yes;
    let days;
    let on;
    let step;
    let free;
    function draw(text, cls) {
      dots.forEach((d, i) => { d.className = i < yes ? 'yes' : ''; });
      cells.forEach((c, i) => { c.className = i < days ? 'done' : ''; });
      count.textContent = yes + ' of 35 say yes';
      count.className = 'av-count' + (yes >= NEED ? ' ok' : '');
      daylbl.textContent = on ? 'Switched on' : 'Two-week clock: day ' + days + ' of 14';
      daylbl.className = 'av-daylbl' + (on ? ' ok' : '');
      msg.textContent = text;
      msg.className = 'av-msg' + (cls ? ' ' + cls : '');
      minus.hidden = !free;
      plus.hidden = !free;
      minus.disabled = on || yes === 0;
      plus.disabled = on || yes === TOTAL;
      day.hidden = !free || on;
      next.hidden = free || step >= STORY.length - 1;
      if (!next.hidden) next.textContent = NEXT[step];
      tryBtn.hidden = free || step < STORY.length - 1;
    }
    function showStep() {
      const s = STORY[step];
      yes = s.yes; days = s.days; on = !!s.on;
      draw(s.text, s.cls || '');
    }
    function story() {
      free = false; step = 0;
      if (cap) cap.textContent = capStory;
      showStep();
    }
    function status() {
      if (yes >= NEED) return 'Day ' + days + ' of 14. Enough yes votes. Keep it there.';
      return 'Day ' + days + ' of 14. Not enough yes votes yet.';
    }
    next.addEventListener('click', () => { if (!free && step < STORY.length - 1) { step += 1; showStep(); } });
    tryBtn.addEventListener('click', () => {
      free = true; yes = 20; days = 0; on = false;
      if (cap) cap.textContent = 'Your turn. Use − and + to set the yes votes, then let the days go by.';
      draw(status(), '');
    });
    minus.addEventListener('click', () => { if (free && yes > 0) { yes -= 1; draw(status(), ''); } });
    plus.addEventListener('click', () => { if (free && yes < TOTAL) { yes += 1; draw(status(), ''); } });
    day.addEventListener('click', () => {
      if (!free || on) return;
      if (yes < NEED) {
        const had = days;
        days = 0;
        return draw(had ? 'Support fell below 80%, so the clock went back to day 0.' : 'Another day with too few yes votes. The clock stays at day 0.', 'bad');
      }
      days += 1;
      if (days >= DAYS) {
        on = true;
        return draw('Two weeks at 80% or more. The feature is now on for every server, starting on the same page.', 'ok');
      }
      return draw(status(), '');
    });
    reset.addEventListener('click', story);
    story();
  }

  // ---- live: features being voted on right now -----------------------------------
  function liveAmend(root) {
    const status = root.querySelector('[data-role="status"]');
    const list = root.querySelector('[data-role="list"]');
    const total = root.querySelector('[data-role="total"]');
    const refresh = root.querySelector('[data-role="refresh"]');
    const recentWrap = root.querySelector('[data-role="recent-wrap"]');
    const recent = root.querySelector('[data-role="recent"]');
    const URL_ = 'https://api.xrpscan.com/api/v1/amendments';
    const RECENT_DAYS = 30;
    const XLS = /^XLS-\d{1,4}$/;
    // Plain names for features a reader might meet in these lessons.
    const PLAIN = {
      LendingProtocol: 'Lending: loans on the ledger',
      LendingProtocolV1_1: 'Lending, first update',
      SingleAssetVault: 'Vaults: shared pools of one asset',
      ConfidentialTransfer: 'Confidential transfers: private amounts',
      DynamicMPT: 'MPTs whose settings can change later',
      Sponsor: 'Sponsors: someone else covers your fees and reserve',
      XChainBridge: 'Bridges to other blockchains',
      Batch: 'Batch: several transactions sent as one',
      PermissionDelegation: 'Letting another account act for you',
    };
    function plain(n) {
      if (PLAIN[n]) return PLAIN[n];
      return n.indexOf('fix') === 0 ? 'A bug fix' : n;
    }
    function head(a) {
      const name = document.createElement('p');
      name.className = 'lam-name';
      name.appendChild(document.createTextNode(plain(a.name)));
      const tagText = typeof a.xls === 'string' && XLS.test(a.xls) ? a.xls : '';
      if (tagText) {
        const tag = document.createElement('span');
        tag.className = 'lam-xls';
        tag.textContent = tagText;
        name.appendChild(tag);
      }
      return name;
    }
    function onDate(a) {
      const t = typeof a.enabled_on === 'string' ? Date.parse(a.enabled_on) : NaN;
      return Number.isFinite(t) ? t : null;
    }
    function recentRow(a) {
      const li = document.createElement('li');
      li.appendChild(head(a));
      const when = document.createElement('p');
      when.className = 'lam-nums lam-on';
      when.textContent = 'Switched on ' + new Date(onDate(a)).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' }) + '.';
      li.appendChild(when);
      return li;
    }
    let busy = false;
    let loaded = false;
    function row(a) {
      const li = document.createElement('li');
      const name = head(a);
      const bar = document.createElement('div');
      bar.className = 'lam-bar';
      const fill = document.createElement('span');
      fill.style.width = Math.min(100, (a.count / a.validations) * 100) + '%';
      if (a.count >= a.threshold) fill.className = 'met';
      const need = document.createElement('i');
      need.style.left = Math.min(100, (a.threshold / a.validations) * 100) + '%';
      bar.appendChild(fill);
      bar.appendChild(need);
      const nums = document.createElement('p');
      nums.className = 'lam-nums';
      nums.textContent = a.count + ' of ' + a.validations + ' say yes. Needs ' + a.threshold + '.' + (a.majority ? ' Over 80% now, so the two-week clock is running.' : '');
      li.appendChild(name);
      li.appendChild(bar);
      li.appendChild(nums);
      return li;
    }
    async function load() {
      if (busy) return;
      busy = true;
      status.textContent = 'Checking the latest votes...';
      try {
        const r = await fetch(URL_, { headers: { accept: 'application/json' } });
        if (!r.ok) throw new Error('status ' + r.status);
        const all = await r.json();
        if (!Array.isArray(all)) throw new Error('shape');
        const ok = (a) => a && typeof a.name === 'string' && Number.isInteger(a.count) && Number.isInteger(a.threshold) && Number.isInteger(a.validations) && a.validations > 0;
        const enabled = all.filter((a) => a && a.enabled === true && typeof a.name === 'string');
        const names = enabled.map((a) => a.name);
        // Skip an old version when a newer one with a longer name is already on (Batch vs BatchV1_1).
        const open = all.filter((a) => ok(a) && a.enabled !== true && a.count > 0 && !names.some((n) => n !== a.name && n.indexOf(a.name) === 0));
        open.sort((x, y) => y.count - x.count);
        list.textContent = '';
        open.slice(0, 6).forEach((a) => list.appendChild(row(a)));
        if (!open.length) list.appendChild(Object.assign(document.createElement('li'), { textContent: 'Nothing is being voted on right now.' }));
        const cutoff = Date.now() - RECENT_DAYS * 86400000;
        const fresh = enabled.filter((a) => onDate(a) !== null && onDate(a) >= cutoff).sort((x, y) => onDate(y) - onDate(x));
        recent.textContent = '';
        fresh.slice(0, 3).forEach((a) => recent.appendChild(recentRow(a)));
        recentWrap.hidden = !fresh.length;
        total.textContent = enabled.length + ' features have been switched on so far.';
        status.textContent = 'Latest count of yes votes from the trusted validators.';
        loaded = true;
      } catch (e) {
        status.textContent = loaded
          ? 'Couldn’t reach the ledger just now. These are the last votes we got.'
          : 'Couldn’t reach the ledger just now. Press the button in a moment.';
      }
      busy = false;
    }
    if (refresh) refresh.addEventListener('click', load);
    load();
  }

  // ---- try it: your share of a vault (lesson 6) ------------------------------------
  // Share value = assets in the vault (cash plus loans owed) / shares, per xrpl.org
  // Single Asset Vaults. The story is pretend; numbers chosen to stay whole.
  function vaultLife(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const el = { barin: $('barin'), barout: $('barout'), inn: $('in'), out: $('out'), total: $('total'), shares: $('shares'), each: $('each'), worth: $('worth'), msg: $('msg'), free: $('free'), dep: $('dep'), minus: $('minus'), plus: $('plus'), next: $('next'), earn: $('earn'), lose: $('lose'), tryBtn: $('try'), reset: $('reset'), cap: $('cap') };
    const capStory = el.cap ? el.cap.textContent : '';
    const STORY = [
      { inn: 100000, out: 0, text: 'The vault opens. Other people put in 99,000 dollar tokens and you put in 1,000. You get 1,000 shares, so you own 1% of the vault.' },
      { inn: 20000, out: 80000, text: 'The broker lends 80,000 to borrowers. Only 20,000 is left in the vault, but the loans still count. Borrowers owe that money back.' },
      { inn: 24000, out: 80000, cls: 'ok', text: 'Borrowers pay 4,000 in interest. The vault now holds 104,000, so each share is worth 1.04. Your shares are worth 1,040.' },
      { inn: 25000, out: 77000, cls: 'bad', text: 'One borrower stops paying and still owes 3,000. The broker’s own money covers 1,000. The vault takes the other 2,000 loss. Your shares drop to 1,020.' },
      { inn: 102000, out: 0, cls: 'ok', text: 'The other loans are paid back. You cash out your 1,000 shares and get 1,020 tokens. A bad loan cost you, but the interest more than made up for it.' },
    ];
    const NEXT = ['Lend some out', 'Interest comes in', 'A loan goes bad', 'Loans paid back', ''];
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    let step = 0;
    let free = false;
    let mine = 1000;
    let total = 100000;
    let start = 1000;
    let last = null;
    function show(inn, out, shares, all, msgText, cls) {
      const tot = inn + out;
      const each = tot / all;
      el.barin.style.width = (inn / Math.max(tot, 1)) * 100 + '%';
      el.barout.style.width = (out / Math.max(tot, 1)) * 100 + '%';
      el.inn.textContent = fmt(inn);
      el.out.textContent = fmt(out);
      el.total.textContent = fmt(tot);
      el.shares.textContent = fmt(shares);
      let e3 = each.toFixed(3);
      if (e3.slice(-1) === '0') e3 = e3.slice(0, -1);
      el.each.textContent = e3;
      const worth = shares * each;
      el.worth.textContent = fmt(worth);
      el.worth.className = last === null ? '' : worth > last + 0.5 ? 'up' : worth < last - 0.5 ? 'down' : '';
      last = worth;
      el.msg.textContent = msgText;
      el.msg.className = 'av-msg' + (cls ? ' ' + cls : '');
    }
    function buttons() {
      el.free.hidden = !free;
      el.next.hidden = free || step >= STORY.length - 1;
      if (!el.next.hidden) el.next.textContent = NEXT[step];
      el.tryBtn.hidden = free || step < STORY.length - 1;
      el.earn.hidden = !free;
      el.lose.hidden = !free;
    }
    function storyStep() {
      const s = STORY[step];
      if (step === 0) last = null;
      start = 1000;
      show(s.inn, s.out, 1000, 100000, s.text, s.cls || '');
      buttons();
    }
    function freeDraw(text, cls) {
      // All money sits in the vault for the free play; shares = total at the start.
      show(Math.round(total * 0.2), total - Math.round(total * 0.2), mine, 100000, text, cls);
      el.dep.textContent = 'You put in ' + fmt(start);
      el.minus.disabled = start <= 500 || total !== 100000;
      el.plus.disabled = start >= 10000 || total !== 100000;
      buttons();
    }
    function freeStart(text) {
      free = true; total = 100000; mine = start; last = null;
      freeDraw(text || 'Pick how much you put in, then see what happens to it. The vault holds 100,000 tokens in all, and most of it is lent out.', '');
    }
    el.next.addEventListener('click', () => { if (!free && step < STORY.length - 1) { step += 1; storyStep(); } });
    el.tryBtn.addEventListener('click', () => {
      start = 1000;
      if (el.cap) el.cap.textContent = 'Your turn. Interest adds 2% to the whole vault. A bad loan takes 1.5% away.';
      freeStart();
    });
    el.minus.addEventListener('click', () => { if (start > 500) { start -= 500; freeStart(); } });
    el.plus.addEventListener('click', () => { if (start < 10000) { start += 500; freeStart(); } });
    el.earn.addEventListener('click', () => { total = Math.round(total * 1.02); freeDraw('Borrowers paid interest. Every share is worth a bit more, yours included.', 'ok'); });
    el.lose.addEventListener('click', () => { total = Math.round(total * 0.985); freeDraw('A loan went bad. Every share is worth a bit less, yours included.', 'bad'); });
    el.reset.addEventListener('click', () => { free = false; step = 0; if (el.cap) el.cap.textContent = capStory; storyStep(); });
    storyStep();
  }

  // ---- try it: pay back a loan (lesson 7) ------------------------------------
  // Equal payments on a fixed schedule (standard amortization), interest on
  // what is still owed. Late payments add a late fee; after the grace period
  // the broker may default the loan (LoanManage). Numbers are pretend.
  function loanLife(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const ui = { barpaid: $('barpaid'), barowed: $('barowed'), paidprin: $('paidprin'), owed: $('owed'), count: $('count'), status: $('status'), due: $('due'), interest: $('interest'), msg: $('msg'), pay: $('pay'), skip: $('skip'), late: $('late'), wait: $('wait'), impair: $('impair'), dflt: $('default'), early: $('early'), reset: $('reset') };
    const P = 1200, N = 12, R = 0.10 / 12, LATE_FEE = 5, EARLY = 0.01;
    const PMT = Math.round((P * R / (1 - Math.pow(1 + R, -N))) * 100) / 100;
    const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let bal, k, interest, state, graceOver, flagged;
    const STATUS = { ok: 'On schedule', late: 'Past due', impaired: 'Impaired', default: 'In default', done: 'Paid off' };
    function draw(text, cls) {
      const paid = P - bal;
      ui.barpaid.style.width = (paid / P) * 100 + '%';
      ui.barowed.style.width = (bal / P) * 100 + '%';
      ui.paidprin.textContent = money(paid);
      ui.owed.textContent = money(bal);
      ui.count.textContent = k + ' of ' + N;
      ui.status.textContent = STATUS[state];
      ui.status.className = state === 'ok' || state === 'done' ? (state === 'done' ? 'up' : '') : 'down';
      const last = k === N - 1;
      const next = last ? bal + bal * R : PMT;
      ui.due.textContent = state === 'done' || state === 'default' ? 'none' : money(state === 'ok' ? next : next + LATE_FEE);
      ui.interest.textContent = money(interest);
      ui.msg.textContent = text;
      ui.msg.className = 'av-msg' + (cls ? ' ' + cls : '');
      const live = state !== 'done' && state !== 'default';
      ui.pay.hidden = state !== 'ok';
      ui.skip.hidden = state !== 'ok';
      ui.early.hidden = state !== 'ok';
      ui.late.hidden = !(state === 'late' || state === 'impaired');
      ui.wait.hidden = !(live && state !== 'ok' && !graceOver);
      ui.impair.hidden = !(state === 'late' && !flagged);
      ui.dflt.hidden = !(live && state !== 'ok' && graceOver);
    }
    function payOne(extra) {
      const i = Math.round(bal * R * 100) / 100;
      const prin = k === N - 1 ? bal : Math.round((PMT - i) * 100) / 100;
      bal = Math.max(0, Math.round((bal - prin) * 100) / 100);
      interest += i;
      k += 1;
      return { i, prin, total: i + prin + extra };
    }
    function finished() { return k >= N; }
    function start() {
      bal = P; k = 0; interest = 0; state = 'ok'; graceOver = false; flagged = false;
      draw('You borrowed 1,200 tokens. Each monthly payment is ' + money(PMT) + '.', '');
    }
    ui.pay.addEventListener('click', () => {
      const p = payOne(0);
      if (finished()) { state = 'done'; draw('Paid in full. On top of the 1,200, you paid ' + money(interest) + ' in interest.', 'ok'); return; }
      draw('Payment ' + k + ': ' + money(p.i) + ' was interest and ' + money(p.prin) + ' paid down the loan.', 'ok');
    });
    ui.skip.addEventListener('click', () => {
      state = 'late';
      draw('The due date passed with no payment. The loan is past due. You can still pay, with the late fee.', 'bad');
    });
    ui.wait.addEventListener('click', () => {
      graceOver = true;
      draw('The grace period ran out. The broker is now allowed to declare the loan in default.', 'bad');
    });
    ui.impair.addEventListener('click', () => {
      state = 'impaired'; flagged = true;
      draw('The broker flagged the loan as shaky. The vault now counts a possible loss of ' + money(bal) + ', so nobody can cash out ahead of it.', 'bad');
    });
    ui.late.addEventListener('click', () => {
      const was = state;
      const p = payOne(LATE_FEE);
      state = finished() ? 'done' : 'ok'; graceOver = false; flagged = false;
      const off = was === 'impaired' ? ' The flag comes off.' : '';
      draw('Paid late: ' + money(p.total) + ', including the ' + money(LATE_FEE) + ' late fee. Back on schedule.' + off, 'ok');
    });
    ui.dflt.addEventListener('click', () => {
      const lost = bal;
      const cover = Math.round(lost * 0.1 * 100) / 100;
      state = 'default';
      draw('Default. ' + money(lost) + ' is never coming back. The broker’s cushion covers ' + money(cover) + ' and the vault takes the other ' + money(lost - cover) + ', so every share loses a little.', 'bad');
    });
    ui.early.addEventListener('click', () => {
      const fee = Math.round(bal * EARLY * 100) / 100;
      const left = N - k;
      const owed = bal;
      bal = 0; k = N; state = 'done';
      draw('Paid off early: ' + money(owed) + ' plus a ' + money(fee) + ' early payoff fee. No more interest on the ' + left + ' payments you skipped.', 'ok');
    });
    ui.reset.addEventListener('click', start);
    start();
  }

  // ---- watch a loan get signed (lesson 7) ------------------------------------
  // LoanSet needs both the broker's and the borrower's signature (xrpl.org);
  // either side may write and sign it first. Pretend numbers.
  function loanSign(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const ui = { sigb: $('sigb'), sigr: $('sigr'), ledger: $('ledger'), vault: $('vault'), bor: $('bor'), msg: $('msg'), next: $('next'), one: $('one'), reset: $('reset') };
    const rows = Array.from(root.querySelectorAll('[data-row]'));
    const STEPS = [
      { btn: 'Write the terms', msg: 'The broker and the borrower have agreed on a loan. Now it goes on paper.' },
      { btn: 'Broker signs', msg: 'The terms go into one transaction. Nothing has moved yet.' },
      { btn: 'Borrower signs', msg: 'The broker signed. On its own, that does nothing. Try sending it now, or let the borrower sign.' },
      { btn: 'Send it to the ledger', msg: 'Both signatures are on. Now the ledger will take it.' },
      { btn: '', msg: 'Accepted. 1,200 tokens moved from the vault to the borrower, and the terms are locked for good.' },
    ];
    let step = 0;
    function sig(n, on) { n.textContent = on ? 'Signed' : 'not signed'; n.className = on ? 'yes' : ''; }
    function draw(cls) {
      rows.forEach((r, i) => { r.className = step >= 1 ? 'on' : ''; r.style.transitionDelay = step === 1 ? i * 0.12 + 's' : '0s'; });
      sig(ui.sigb, step >= 2);
      sig(ui.sigr, step >= 3);
      const done = step >= 4;
      ui.ledger.textContent = done ? 'XRP Ledger: accepted' : 'XRP Ledger: waiting';
      ui.ledger.className = 'ls-ledger' + (done ? ' yes' : '');
      ui.vault.textContent = done ? '98,800' : '100,000';
      ui.bor.textContent = done ? '1,200' : '0';
      ui.msg.textContent = STEPS[step].msg;
      ui.msg.className = 'av-msg' + (cls ? ' ' + cls : done ? ' ok' : '');
      ui.next.hidden = done;
      if (!done) ui.next.textContent = STEPS[step].btn;
      ui.one.hidden = step !== 2;
    }
    ui.next.addEventListener('click', () => { if (step < 4) { step += 1; draw(); } });
    ui.one.addEventListener('click', () => {
      ui.ledger.textContent = 'XRP Ledger: refused';
      ui.ledger.className = 'ls-ledger no';
      ui.msg.textContent = 'Refused. The borrower’s signature is missing, so no money moves. A loan needs both.';
      ui.msg.className = 'av-msg bad';
    });
    ui.reset.addEventListener('click', () => { step = 0; draw(); });
    draw();
  }

  // ---- where each payment goes (lesson 7) ----------------------------------
  // Same pretend loan as loan-life: 1,200 at 10% a year, 12 equal payments.
  // The broker's management fee is a share of the interest (10% here).
  function loanSplit(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const input = root.querySelector('input[type="range"]');
    const ui = { n: $('n'), bprin: $('bprin'), bdep: $('bdep'), bbrk: $('bbrk'), prin: $('prin'), dep: $('dep'), brk: $('brk'), cols: $('cols'), msg: $('msg') };
    const P = 1200, N = 12, R = 0.10 / 12, CUT = 0.10;
    const PMT = Math.round((P * R / (1 - Math.pow(1 + R, -N))) * 100) / 100;
    const money = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const plan = [];
    let bal = P;
    for (let k = 0; k < N; k++) {
      const i = Math.round(bal * R * 100) / 100;
      const prin = k === N - 1 ? bal : Math.round((PMT - i) * 100) / 100;
      bal = Math.round((bal - prin) * 100) / 100;
      const brk = Math.round(i * CUT * 100) / 100;
      plan.push({ prin, dep: Math.round((i - brk) * 100) / 100, brk, total: prin + i });
    }
    // The columns show only the interest in each payment, so the shrink is easy to see.
    const maxInt = Math.max(...plan.map((p) => p.dep + p.brk));
    const cols = plan.map((p, k) => {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'lsp-col';
      c.setAttribute('aria-label', 'Payment ' + (k + 1));
      [['c-brk', p.brk], ['c-dep', p.dep]].forEach(([cls, v]) => {
        const s = document.createElement('span');
        s.className = cls;
        s.style.height = (v / maxInt) * 100 + '%';
        c.appendChild(s);
      });
      c.addEventListener('click', () => { input.value = String(k + 1); show(); });
      ui.cols.appendChild(c);
      return c;
    });
    function show() {
      const k = Math.min(N, Math.max(1, Number(input.value) || 1)) - 1;
      const p = plan[k];
      ui.n.textContent = String(k + 1);
      ui.bprin.style.width = (p.prin / p.total) * 100 + '%';
      ui.bdep.style.width = (p.dep / p.total) * 100 + '%';
      ui.bbrk.style.width = (p.brk / p.total) * 100 + '%';
      ui.prin.textContent = money(p.prin);
      ui.dep.textContent = money(p.dep);
      ui.brk.textContent = money(p.brk);
      cols.forEach((c, j) => c.setAttribute('aria-pressed', j === k ? 'true' : 'false'));
      ui.msg.textContent = k === 0
        ? 'Early on, more of each payment is interest, because the whole loan is still owed.'
        : k === N - 1 ? 'By the last payment, almost all of it pays down the loan.'
          : 'Payment ' + (k + 1) + ': ' + money(p.dep + p.brk) + ' of interest, ' + money(p.dep) + ' of it for depositors.';
    }
    input.addEventListener('input', show);
    show();
  }

  // ---- earn from a vault (lesson 7) ----------------------------------------
  // Depositors share the interest on what is lent out, minus the broker's
  // management fee. Pretend numbers; losses and timing left out.
  function loanYield(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const inp = (id) => root.querySelector('#' + id);
    const ins = { dep: inp('ly-dep'), rate: inp('ly-rate'), lent: inp('ly-lent'), cut: inp('ly-cut') };
    const ui = { depv: $('depv'), ratev: $('ratev'), lentv: $('lentv'), cutv: $('cutv'), earn: $('earn'), pct: $('pct'), sdep: $('sdep'), sbrk: $('sbrk'), sidle: $('sidle'), note: $('note') };
    const num = (n) => Number(n.value) || 0;
    function show() {
      const dep = num(ins.dep), rate = num(ins.rate) / 100, lent = num(ins.lent) / 100, cut = num(ins.cut) / 100;
      const y = rate * lent * (1 - cut);
      ui.depv.textContent = dep.toLocaleString('en-US');
      ui.ratev.textContent = Math.round(rate * 100) + '%';
      ui.lentv.textContent = Math.round(lent * 100) + '%';
      ui.cutv.textContent = Math.round(cut * 100) + '%';
      ui.earn.textContent = Math.round(dep * y).toLocaleString('en-US');
      ui.pct.textContent = (Math.round(y * 1000) / 10).toFixed(1) + '%';
      // Bar: of the money in the vault, the part earning for depositors, the
      // broker's share of that interest, and the part sitting idle.
      ui.sdep.style.width = lent * (1 - cut) * 100 + '%';
      ui.sbrk.style.width = lent * cut * 100 + '%';
      ui.sidle.style.width = (1 - lent) * 100 + '%';
      ui.note.textContent = lent === 0
        ? 'Nothing is lent out, so nothing earns. Money has to be lent to earn interest.'
        : lent < 1
          ? 'Only the lent-out part earns. The ' + Math.round((1 - lent) * 100) + '% sitting in the vault earns nothing.'
          : 'Everything is lent out, so it all earns. But nothing is left for people who want to cash out.';
    }
    Object.values(ins).forEach((n) => n.addEventListener('input', show));
    show();
  }

  // ---- the missed-payment clock (lesson 7) ---------------------------------
  // Late payments are allowed (LoanPay, with the late fee and late interest);
  // the broker may impair a loan (LoanManage) and may default it only after the
  // due date and grace period have passed. Grace period here: 15 days.
  function loanClock(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const input = root.querySelector('input[type="range"]');
    const ui = { when: $('when'), dot: $('dot'), pay: $('pay'), fee: $('fee'), flag: $('flag'), dflt: $('dflt'), msg: $('msg') };
    const MIN = -10, MAX = 40, GRACE = 15;
    function cell(n, on, text) { n.textContent = text || (on ? 'Yes' : 'No'); n.className = on ? 'yes' : 'no'; }
    function show() {
      const d = Math.min(MAX, Math.max(MIN, Number(input.value) || 0));
      const days = (n) => n + (n === 1 ? ' day' : ' days');
      ui.when.textContent = d < 0 ? days(-d) + ' before the payment is due' : d === 0 ? 'The payment is due today' : days(d) + ' past due';
      ui.dot.style.left = ((d - MIN) / (MAX - MIN)) * 100 + '%';
      cell(ui.pay, true, d > GRACE ? 'Yes, until default' : 'Yes');
      cell(ui.fee, d > 0);
      cell(ui.flag, true);
      cell(ui.dflt, d > GRACE);
      let text, cls = '';
      if (d <= 0) text = 'On schedule. Paying today costs the normal amount, nothing extra.';
      else if (d <= GRACE) { text = 'Past due. The borrower can still pay, with the late fee. The broker can’t call it a default yet.'; cls = 'warn'; }
      else { text = 'The grace period is over. The broker may now declare default, and the loss is shared out.'; cls = 'bad'; }
      ui.msg.textContent = text;
      ui.msg.className = 'av-msg' + (cls ? ' ' + cls : '');
      root.setAttribute('data-zone', d <= 0 ? 'ok' : d <= GRACE ? 'grace' : 'over');
    }
    input.addEventListener('input', show);
    show();
  }

  // ---- try it: make a vault (lesson 6) ---------------------------------------------
  // Choices map to VaultCreate (xrpl.org): Asset, tfVaultPrivate + DomainID,
  // VaultKind, tfVaultShareNonTransferable. Asset, private, kind and share
  // transfer can't be changed after the vault is created.
  function vaultMake(root) {
    const qs = Array.from(root.querySelectorAll('[data-q]'));
    const make = root.querySelector('[data-role="make"]');
    const reset = root.querySelector('[data-role="reset"]');
    const out = root.querySelector('[data-role="out"]');
    const title = root.querySelector('[data-role="title"]');
    const lock = root.querySelector('[data-role="lock"]');
    const pick = {};
    qs.forEach((q) => {
      const key = q.getAttribute('data-q');
      const btns = Array.from(q.querySelectorAll('button'));
      pick[key] = 0;
      btns.forEach((b) => b.addEventListener('click', () => {
        if (b.disabled) return;
        pick[key] = Number(b.getAttribute('data-v'));
        btns.forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
      }));
    });
    function setLocked(on) {
      qs.forEach((q) => q.querySelectorAll('button').forEach((b) => { b.disabled = on; }));
      make.hidden = on;
      reset.hidden = !on;
      out.hidden = !on;
    }
    make.addEventListener('click', () => {
      const money = pick.asset ? 'dollar token' : 'XRP';
      const who = pick.who ? 'private' : 'public';
      const kind = pick.kind ? 'fixed-schedule' : 'open';
      title.textContent = 'Done. You made a ' + who + ', ' + kind + ' ' + money + ' vault.';
      let text = 'Locked in for good: the money it holds, who can join, the schedule and whether shares can be passed on.';
      if (pick.who) text += ' It points to a guest list of accepted passes, which can be updated.';
      if (pick.kind) text += ' Its sign-up and pay-back dates are set now too, and can’t move.';
      lock.textContent = text;
      setLocked(true);
    });
    reset.addEventListener('click', () => setLocked(false));
  }

  // ---- fixed-schedule vault stages (lesson 6) --------------------------------------
  // From the xrpl.org table: Subscription allows deposit and withdraw, no new loans;
  // Investment blocks deposit and withdraw, allows new loans; Redemption allows
  // withdraw only.
  function vaultStages(root) {
    const STAGES = [
      { say: 'The vault takes sign-ups. People can put money in or change their minds and take it out.', dep: true, wd: true, loan: false },
      { say: 'The money is locked so the broker can lend it out. Nobody can add or remove money until this stage ends.', dep: false, wd: false, loan: true },
      { say: 'Loans come due and get paid back. No new loans go out, and everyone can take their share home.', dep: false, wd: true, loan: false },
    ];
    const tabs = Array.from(root.querySelectorAll('[data-stage]'));
    const say = root.querySelector('[data-role="say"]');
    const cells = { dep: root.querySelector('[data-role="dep"]'), wd: root.querySelector('[data-role="wd"]'), loan: root.querySelector('[data-role="loan"]') };
    function pick(i) {
      const s = STAGES[i];
      tabs.forEach((t, j) => t.setAttribute('aria-selected', j === i ? 'true' : 'false'));
      say.textContent = s.say;
      Object.keys(cells).forEach((k) => { cells[k].textContent = s[k] ? 'Yes' : 'No'; cells[k].className = s[k] ? 'yes' : 'no'; });
    }
    tabs.forEach((t) => t.addEventListener('click', () => pick(Number(t.getAttribute('data-stage')))));
    pick(0);
  }

  // ---- live: the lending vote (lesson 6) -------------------------------------------
  // Majority time comes from the ledger's Amendments entry (Ripple epoch seconds,
  // as served by XRPScan). Switch-on is the earliest possible: majority + 14 days.
  // One live vote box per lesson that needs one: the same code, a different
  // list of features.
  const LENDING_VOTES = [
    ['SingleAssetVault', 'Vaults', 'XLS-65'],
    ['LendingProtocol', 'Lending', 'XLS-66'],
    ['LendingProtocolV1_1', 'Lending update (fixed-schedule vaults)', 'XLS-66'],
  ];
  const PRIVACY_VOTES = [
    ['ConfidentialTransfer', 'Confidential Transfers', 'XLS-96'],
    ['DynamicMPT', 'Changing a token\u2019s settings later', 'XLS-94'],
  ];
  function liveLending(root) { liveVotes(root, LENDING_VOTES); }
  function liveConfidential(root) { liveVotes(root, PRIVACY_VOTES); }
  function liveVotes(root, WANT) {
    const status = root.querySelector('[data-role="status"]');
    const list = root.querySelector('[data-role="list"]');
    const refresh = root.querySelector('[data-role="refresh"]');
    const RIPPLE_EPOCH = 946684800;
    const day = (ms) => new Date(ms).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' });
    let busy = false;
    let loaded = false;
    function row(a, label, xls) {
      const li = document.createElement('li');
      const name = document.createElement('p');
      name.className = 'lam-name';
      name.appendChild(document.createTextNode(label));
      const tag = document.createElement('span');
      tag.className = 'lam-xls';
      tag.textContent = xls;
      name.appendChild(tag);
      li.appendChild(name);
      const nums = document.createElement('p');
      nums.className = 'lam-nums';
      if (a.enabled === true) {
        const t = typeof a.enabled_on === 'string' ? Date.parse(a.enabled_on) : NaN;
        nums.className += ' lam-when';
        nums.textContent = Number.isFinite(t) ? 'Switched on ' + day(t) + '.' : 'Switched on.';
        li.appendChild(nums);
        return li;
      }
      const bar = document.createElement('div');
      bar.className = 'lam-bar';
      const fill = document.createElement('span');
      fill.style.width = Math.min(100, (a.count / a.validations) * 100) + '%';
      if (a.count >= a.threshold) fill.className = 'met';
      const need = document.createElement('i');
      need.style.left = Math.min(100, (a.threshold / a.validations) * 100) + '%';
      bar.appendChild(fill);
      bar.appendChild(need);
      li.appendChild(bar);
      let text = a.count + ' of ' + a.validations + ' say yes. Needs ' + a.threshold + '.';
      if (Number.isInteger(a.majority) && a.majority > 0) {
        const since = (a.majority + RIPPLE_EPOCH) * 1000;
        text += ' Over 80% since ' + day(since) + '. If it holds, it switches on about ' + day(since + 14 * 86400000) + '.';
        nums.className += ' lam-when';
      } else {
        text += ' The two-week clock isn’t running.';
      }
      nums.textContent = text;
      li.appendChild(nums);
      return li;
    }
    async function load() {
      if (busy) return;
      busy = true;
      status.textContent = 'Checking the latest votes...';
      try {
        const r = await fetch('https://api.xrpscan.com/api/v1/amendments', { headers: { accept: 'application/json' } });
        if (!r.ok) throw new Error('status ' + r.status);
        const all = await r.json();
        if (!Array.isArray(all)) throw new Error('shape');
        const ok = (a) => a && typeof a.name === 'string' && (a.enabled === true || (Number.isInteger(a.count) && Number.isInteger(a.threshold) && Number.isInteger(a.validations) && a.validations > 0));
        const rows = WANT.map(([n, label, xls]) => [all.find((a) => ok(a) && a.name === n), label, xls]).filter((x) => x[0]);
        if (!rows.length) throw new Error('missing');
        list.textContent = '';
        rows.forEach(([a, label, xls]) => list.appendChild(row(a, label, xls)));
        status.textContent = 'Latest count of yes votes from the trusted validators.';
        loaded = true;
      } catch (e) {
        status.textContent = loaded
          ? 'Couldn’t reach the ledger just now. These are the last votes we got.'
          : 'Couldn’t reach the ledger just now. Press the button in a moment.';
      }
      busy = false;
    }
    if (refresh) refresh.addEventListener('click', load);
    load();
  }

  // ---- live: what's inside the newest page ----------------------------------------
  function liveTokens(root) {
    const status = root.querySelector('[data-role="status"]');
    const out = {
      xrp: root.querySelector('[data-role="xrp"]'),
      tok: root.querySelector('[data-role="tok"]'),
      trust: root.querySelector('[data-role="trust"]'),
      swap: root.querySelector('[data-role="swap"]'),
    };
    const also = root.querySelector('[data-role="also"]');
    // Plain names for the rest of the page, grouped by transaction type prefix.
    const KINDS = [
      [/^Batch$/, ['bundle of transactions sent as one', 'bundles of transactions sent as one']],
      [/^AMM/, ['trading pool move', 'trading pool moves']],
      [/^NFToken/, ['NFT move', 'NFT moves']],
      [/^Escrow/, ['escrow move', 'escrow moves']],
      [/^Check/, ['check', 'checks']],
      [/^MPToken/, ['MPT move', 'MPT moves']],
      [/^(AccountSet|SetRegularKey|SignerListSet|DepositPreauth|TicketCreate)$/, ['account setting change', 'account setting changes']],
      [/^Oracle/, ['data feed update', 'data feed updates']],
    ];
    function kindOf(type) {
      for (let i = 0; i < KINDS.length; i++) if (KINDS[i][0].test(type)) return KINDS[i][1];
      return ['other', 'other'];
    }
    const refresh = root.querySelector('[data-role="refresh"]');
    const card = root.querySelector('.sp-grid');
    const BASE = 'https://api.xrpscan.com/api/v1/';
    let busy = false;
    let lastIndex = 0;
    async function newestIndex() {
      const r = await fetch(BASE + 'ledgers', { headers: { accept: 'application/json' } });
      if (!r.ok) throw new Error('status ' + r.status);
      const body = await r.json();
      let best = 0;
      (Array.isArray(body && body.ledgers) ? body.ledgers : []).forEach((l) => {
        if (l && Number.isInteger(l.ledger_index) && l.ledger_index > best) best = l.ledger_index;
      });
      if (!best) throw new Error('no ledger');
      return best;
    }
    async function load(clicked) {
      if (busy) return;
      busy = true;
      status.textContent = 'Opening the newest page...';
      try {
        const idx = await newestIndex();
        if (clicked && idx === lastIndex) {
          status.textContent = 'Still page ' + idx.toLocaleString('en-US') + '. New pages come a few seconds apart, so try again in a moment.';
        } else {
          const r = await fetch(BASE + 'ledger/' + idx + '/transactions', { headers: { accept: 'application/json' } });
          if (!r.ok) throw new Error('status ' + r.status);
          const txs = await r.json();
          if (!Array.isArray(txs)) throw new Error('shape');
          const n = { xrp: 0, tok: 0, trust: 0, swap: 0 };
          const rest = {};
          const more = (k) => { const key = k.join('|'); rest[key] = (rest[key] || 0) + 1; };
          txs.forEach((t) => {
            if (!t || typeof t.TransactionType !== 'string') return;
            const ok = t.meta && t.meta.TransactionResult === 'tesSUCCESS';
            if (!ok) return;
            if (t.TransactionType === 'Payment') {
              const d = t.meta.delivered_amount || t.Amount;
              const cur = d && typeof d === 'object' ? (d.currency || (d.mpt_issuance_id ? 'MPT' : null)) : (typeof d === 'string' || typeof d === 'number' ? 'XRP' : null);
              if (cur === 'XRP') n.xrp++; else if (cur) n.tok++; else more(['other', 'other']);
            } else if (t.TransactionType === 'TrustSet' || t.TransactionType === 'MPTokenAuthorize') n.trust++;
            else if (t.TransactionType === 'OfferCreate' || t.TransactionType === 'OfferCancel') n.swap++;
            else more(kindOf(t.TransactionType));
          });
          const parts = Object.keys(rest)
            .sort((x, y) => (x === 'other|other') - (y === 'other|other') || rest[y] - rest[x])
            .map((k) => rest[k].toLocaleString('en-US') + ' ' + k.split('|')[rest[k] === 1 ? 0 : 1]);
          if (also) also.textContent = parts.length ? 'Also on this page: ' + parts.join(', ') + '.' : 'Nothing else on this page.';
          Object.keys(n).forEach((k) => { out[k].textContent = n[k].toLocaleString('en-US'); });
          lastIndex = idx;
          status.textContent = 'Page ' + idx.toLocaleString('en-US') + '. Only transactions that went through are counted.';
          if (card) { card.classList.remove('fresh'); void card.offsetWidth; card.classList.add('fresh'); }
        }
      } catch (e) {
        status.textContent = lastIndex
          ? 'Couldn’t reach the live ledger just now. These are the last numbers we got.'
          : 'Couldn’t reach the live ledger just now. Press the button in a moment.';
      }
      busy = false;
    }
    if (refresh) refresh.addEventListener('click', () => load(true));
    load(false);
  }

  // ---- lesson 8: Confidential Transfers ------------------------------------
  // Pretend payment: Alice pays Bob 250 dollar tokens. What each viewer can
  // read follows xrpl.org: amounts and balances are readable by the holder,
  // the issuer and any auditor; who paid whom is always public.
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const HEX = '0123456789ABCDEF';
  // A stable scrambled-looking code for a value, so the same number always
  // locks to the same code on the page.
  function code(seed, groups) {
    let h = 2166136261;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const out = [];
    for (let g = 0; g < groups; g++) {
      let part = '';
      for (let k = 0; k < 4; k++) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; part += HEX[h & 15]; }
      out.push(part);
    }
    return out.join(' ');
  }
  // Flicker through random characters, then settle on the final text.
  function scramble(node, finalText) {
    if (node._t) clearTimeout(node._t);
    if (calm()) { node.textContent = finalText; return; }
    let n = 0;
    const tick = () => {
      n += 1;
      if (n >= 6) { node.textContent = finalText; node._t = null; return; }
      node.textContent = finalText.replace(/[0-9A-F]/g, () => HEX[Math.floor(Math.random() * 16)]);
      node._t = setTimeout(tick, 45);
    };
    tick();
  }

  function ctEyes(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const kinds = Array.from(root.querySelectorAll('[data-kind]'));
    const whos = Array.from(root.querySelectorAll('[data-who]'));
    const fields = { amt: [$('amt'), '250.00'], ab: [$('ab'), '750.00'], bb: [$('bb'), '1,250.00'] };
    const msg = $('msg');
    // Which fields each viewer can read when the token is confidential.
    const SEES = { stranger: [], alice: ['amt', 'ab'], bob: ['amt', 'bb'], issuer: ['amt', 'ab', 'bb'], auditor: ['amt', 'ab', 'bb'] };
    const SAY = {
      stranger: 'A stranger sees that Alice paid Bob, and nothing about how much. The balances are locked too.',
      alice: 'Alice can read the amount she sent and her own balance. Bob’s balance is locked to her.',
      bob: 'Bob can read the amount he got and his own balance. Alice’s balance is locked to him.',
      issuer: 'The token’s maker keeps its own locked copy of every balance, so it can read them all.',
      auditor: 'If the token’s maker names an auditor, like a regulator, the auditor gets a copy it can read too. That’s optional.',
    };
    let kind = 'private';
    let who = 'stranger';
    function draw(first) {
      kinds.forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-kind') === kind ? 'true' : 'false'));
      whos.forEach((b) => b.setAttribute('aria-pressed', b.getAttribute('data-who') === who ? 'true' : 'false'));
      Object.keys(fields).forEach((k) => {
        const [node, value] = fields[k];
        const open = kind === 'public' || SEES[who].indexOf(k) !== -1;
        const was = node.className === 'locked';
        node.className = open ? '' : 'locked';
        if (open) node.textContent = value;
        else if (first || !was) scramble(node, code(k + value, 3));
      });
      msg.textContent = kind === 'public'
        ? 'A regular token. Everyone sees everything: the amount and both balances, whoever is looking.'
        : SAY[who];
    }
    kinds.forEach((b) => b.addEventListener('click', () => { kind = b.getAttribute('data-kind'); draw(); }));
    whos.forEach((b) => b.addEventListener('click', () => { who = b.getAttribute('data-who'); draw(); }));
    draw(true);
  }

  // The three checks every private payment's proof must pass (xrpl.org
  // ConfidentialMPTSend): enough balance, amount not below zero, and every
  // locked copy of the amount matching.
  function ctProof(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const input = root.querySelector('input[type="range"]');
    const lie = $('lie');
    const ui = { bal: $('bal'), amtv: $('amtv'), blob: $('blob'), msg: $('msg'), send: $('send'), reset: $('reset') };
    const rows = Array.from(root.querySelectorAll('[data-check]'));
    const START = 300;
    let bal = START;
    let timers = [];
    const amount = () => Math.max(-100, Math.min(500, Number(input.value) || 0));
    function clearChecks() {
      timers.forEach(clearTimeout);
      timers = [];
      rows.forEach((r) => { r.className = ''; const b = r.querySelector('b'); if (b) { b.textContent = ''; b.className = ''; } });
    }
    function show() {
      const a = amount();
      ui.amtv.textContent = String(a);
      ui.bal.textContent = String(bal);
      ui.blob.textContent = code('amt' + a + (lie && lie.checked ? 'x' : ''), 4);
      ui.msg.textContent = 'Pick an amount and send it. The servers only get the scrambled code.';
      ui.msg.className = 'av-msg';
      clearChecks();
    }
    function send() {
      clearChecks();
      const a = amount();
      const results = [a <= bal, a >= 0, !(lie && lie.checked)];
      const gap = calm() ? 0 : 420;
      ui.send.disabled = true;
      ui.msg.textContent = 'Checking the proof...';
      ui.msg.className = 'av-msg';
      rows.forEach((r, i) => {
        timers.push(setTimeout(() => {
          const b = r.querySelector('b');
          if (b) { b.textContent = results[i] ? 'Passed' : 'Failed'; b.className = results[i] ? 'yes' : 'no'; }
        }, gap * (i + 1)));
      });
      timers.push(setTimeout(() => {
        ui.send.disabled = false;
        if (results.every(Boolean)) {
          bal -= a;
          ui.bal.textContent = String(bal);
          ui.msg.textContent = 'Accepted. Bob got ' + a + ' tokens, and the servers never saw the number. Alice has ' + bal + ' left.';
          ui.msg.className = 'av-msg ok';
        } else if (!results[1]) {
          ui.msg.textContent = 'Refused. A payment below zero would quietly pull tokens out of Bob’s account.';
          ui.msg.className = 'av-msg bad';
        } else if (!results[0]) {
          ui.msg.textContent = 'Refused. Alice only has ' + bal + ', so the proof can’t show she has enough.';
          ui.msg.className = 'av-msg bad';
        } else {
          ui.msg.textContent = 'Refused. Bob’s copy says a different number than Alice’s. The proof catches it, so the books can’t drift.';
          ui.msg.className = 'av-msg bad';
        }
      }, gap * (rows.length + 1)));
    }
    input.addEventListener('input', show);
    if (lie) lie.addEventListener('change', show);
    ui.send.addEventListener('click', send);
    ui.reset.addEventListener('click', () => { bal = START; input.value = '100'; if (lie) lie.checked = false; ui.send.disabled = false; show(); });
    show();
  }

  // A private payment from start to finish: move in (public amount), set up,
  // send (lands in the inbox), merge the inbox, move back out (public amount).
  function ctTrip(root) {
    const $ = (r) => root.querySelector('[data-role="' + r + '"]');
    const ui = { apub: $('apub'), apriv: $('apriv'), binbox: $('binbox'), bpriv: $('bpriv'), bpub: $('bpub'), seen: $('seen'), total: $('total'), msg: $('msg'), next: $('next'), tryIt: $('try'), reset: $('reset') };
    const NO = 'not set up';
    const STEPS = [
      { s: { apub: 500, apriv: NO, binbox: NO, bpriv: NO, bpub: 0, total: 0 }, seen: 'Nothing yet.', btn: 'Alice moves 300 in',
        msg: 'The maker of a dollar token has switched on private balances. Alice holds 500 tokens the regular way.' },
      { s: { apub: 200, apriv: 300, binbox: NO, bpriv: NO, bpub: 0, total: 300 }, seen: 'Alice moved 300 tokens into private. Moving in is public, so this number shows.', btn: 'Bob gets ready',
        msg: 'Alice’s 300 are private now. Only she, the token’s maker and any auditor can read that balance.' },
      { s: { apub: 200, apriv: 300, binbox: 0, bpriv: 0, bpub: 0, total: 300 }, seen: 'Bob set up a private balance.', btn: 'Alice pays Bob 120',
        msg: 'Bob can’t get private payments until he has a private balance of his own. He sets one up by moving in zero tokens.' },
      { s: { apub: 200, apriv: 180, binbox: 120, bpriv: 0, bpub: 0, total: 300 }, seen: 'Alice paid Bob. Amount: locked.', btn: 'Bob moves his inbox over', tryIt: true,
        msg: 'The 120 landed in Bob’s inbox, not his balance. Try spending it now, or move it over first.' },
      { s: { apub: 200, apriv: 180, binbox: 0, bpriv: 120, bpub: 0, total: 300 }, seen: 'Bob moved his inbox into his balance. Amount: locked.', btn: 'Bob moves 50 back out',
        msg: 'Now the 120 is in Bob’s balance and he can spend it.' },
      { s: { apub: 200, apriv: 180, binbox: 0, bpriv: 70, bpub: 50, total: 250 }, seen: 'Bob moved 50 tokens out of private. Moving out is public too.', btn: '',
        msg: 'Done. The world saw who paid whom and what went in and out. It never saw the 120.' },
    ];
    const PRIV = ['apriv', 'binbox', 'bpriv'];
    let step = 0;
    function put(k, v, flash) {
      const node = ui[k];
      const text = typeof v === 'number' ? v.toLocaleString('en-US') : v;
      if (node.textContent !== text && flash) {
        node.classList.remove('ct-flash');
        void node.offsetWidth;
        node.classList.add('ct-flash');
      }
      node.textContent = text;
      if (PRIV.indexOf(k) !== -1) node.classList.toggle('ct-mine', typeof v === 'number');
    }
    function draw(flash) {
      const st = STEPS[step];
      Object.keys(st.s).forEach((k) => put(k, st.s[k], flash));
      ui.seen.textContent = st.seen;
      ui.msg.textContent = st.msg;
      ui.msg.className = 'av-msg' + (step === STEPS.length - 1 ? ' ok' : '');
      ui.next.hidden = !st.btn;
      if (st.btn) ui.next.textContent = st.btn;
      ui.tryIt.hidden = !st.tryIt;
    }
    ui.next.addEventListener('click', () => { if (step < STEPS.length - 1) { step += 1; draw(true); } });
    ui.tryIt.addEventListener('click', () => {
      ui.msg.textContent = 'Refused. The 120 is still in Bob’s inbox, and his balance is 0. He has to move it over first.';
      ui.msg.className = 'av-msg bad';
    });
    ui.reset.addEventListener('click', () => { step = 0; draw(false); });
    draw(false);
  }

  const WIDGETS = { 'loan-life': loanLife, 'loan-sign': loanSign, 'loan-split': loanSplit, 'loan-yield': loanYield, 'loan-clock': loanClock, 'vault-make': vaultMake, 'vault-life': vaultLife, 'vault-stages': vaultStages, 'live-lending': liveLending, 'live-confidential': liveConfidential, 'ct-eyes': ctEyes, 'ct-proof': ctProof, 'ct-trip': ctTrip, 'amend-vote': amendVote, 'live-amend': liveAmend, 'token-life': tokenLife, tamper, 'live-chain': liveChain, race, vote, reserve, supply, trust, 'live-tokens': liveTokens };
  document.querySelectorAll('[data-widget]').forEach((root) => {
    const fn = WIDGETS[root.getAttribute('data-widget')];
    if (fn) fn(root);
  });
})();
