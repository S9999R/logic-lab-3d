/* Logic Lab 3D — game controller: levels, wiring rules, tests, tables, quiz, answers. */
(function () {
  'use strict';
  const { Circuit, segsToDigit } = window.LogicSim;
  const LEVELS = window.LEVELS;
  const { bits, skipped } = window.LevelUtil;
  const $ = (s) => document.querySelector(s);
  const el = (tag, attrs, html) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); } if (html != null) e.innerHTML = html; return e; };
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const FAST = /[?&]fast=1/.test(location.search);
  const COLORS = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fb8c00', '#8e24aa', '#eeeeee', '#26c6da'];

  // ---------- persistence ----------
  const KEY = 'logiclab3d.v1';
  let prog;
  try { prog = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { prog = {}; }
  prog.lv = prog.lv || {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (e) { /* private mode */ } };
  const LP = (id) => (prog.lv[id] = prog.lv[id] || { board: false, tables: {}, entries: {}, quiz: {}, wires: null });

  // ---------- sound ----------
  let actx = null;
  const tone = (f, d, type, vol, when) => {
    if (prog.muted) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + (when || 0);
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + 0.02);
    } catch (e) { /* no audio */ }
  };
  const SFX = {
    click: () => tone(1800, 0.04, 'square', 0.05),
    plug: () => { tone(420, 0.06, 'triangle', 0.12); tone(640, 0.08, 'triangle', 0.1, 0.05); },
    unplug: () => tone(300, 0.08, 'triangle', 0.1),
    tick: () => tone(980, 0.05, 'sine', 0.06),
    bad: () => { tone(160, 0.25, 'sawtooth', 0.08); },
    good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, i * 0.09)),
  };

  // ---------- state ----------
  const G = { li: 0, level: null, sim: null, wires: [], pre: [], color: COLORS[0], history: [], testing: false, tab: 'task', obs: null, colorIdx: 0 };

  const board = new window.Board3D($('#view'), {
    onConnect: (a, b) => connect(a, b),
    onToggle: (id) => toggle(id),
    onWireDelete: (w) => deleteWire(w),
    onSelectWire: (w) => { $('#delBtn').disabled = !w || !!w.locked; status(); },
    onPinStart: () => status(),
    onHover: (h, pos) => tooltip(h, pos),
  });

  const partOf = (id) => G.level.parts.find(p => p.id === id);
  const partName = (p) => p.label + (p.sub ? ' (' + p.sub + ')' : '');
  const PIN_FRIENDLY = { y: 'output', out: 'output', in: 'input', Qn: 'Q̄ (Q′)', Cin: 'carry in', Cout: 'carry out' };
  const pinName = (pin) => { const [cid, n] = pin.split('.'); const p = partOf(cid); const isGate = /^(and|or|xor|nand|nor|not)\d$/.test(p.type); let nm = PIN_FRIENDLY[n] || n; if (isGate && /^[a-d]$/.test(n)) nm = 'input ' + n.toUpperCase(); if (/^i\d$/.test(n)) nm = 'input ' + n.slice(1); return (p ? (isGate ? p.label + ' gate' : partName(p)) : cid) + ' · ' + nm; };
  const allWires = () => G.pre.concat(G.wires);

  // ---------- level loading ----------
  function loadLevel(i) {
    G.li = i; G.level = LEVELS[i];
    const L = G.level;
    prog.last = L.id; save();
    G.sim = new Circuit(L.parts);
    G.pre = L.prewired.map(([a, b]) => ({ a, b, color: '#9aa4b5', locked: true }));
    const saved = LP(L.id).wires;
    G.wires = Array.isArray(saved) ? saved.filter(w => G.sim.hasPin(w.a) && G.sim.hasPin(w.b)) : [];
    G.history = []; G.obs = null;
    board.load(L);
    applyWires(true);
    G.sim.resetState();
    renderLevels(); renderPane(); hud(); status();
    $('#rstBtn').style.display = L.check.kind === 'seq' ? '' : 'none';
    $('#levels').classList.remove('open');
  }

  function applyWires(noSave) {
    G.sim.setWires(allWires());
    board.setWires(allWires());
    if (!noSave) { LP(G.level.id).wires = G.wires; save(); }
    hud();
  }

  // ---------- wiring rules ----------
  const MAX_STACK = 4;
  function connect(a, b) {
    if (G.testing) return;
    const sim = G.sim;
    if (allWires().some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { toast('Those two sockets are already connected.', 'warn'); return; }
    if (sim.netOf[a] === sim.netOf[b]) { toast('Already on the same net — that wire would do nothing.', 'warn'); return; }
    const da = sim.netInfo[sim.netOf[a]].drivers, db = sim.netInfo[sim.netOf[b]].drivers;
    if (da.length && db.length) {
      SFX.bad();
      if (sim.isOutput(a) && sim.isOutput(b)) {
        toast('⚡ <b>Short circuit blocked.</b> ' + pinName(a) + ' and ' + pinName(b) + ' are both outputs. Two outputs must never be tied together. Connect an <b>output → input</b>.', 'bad', 5200);
      } else {
        // one clicked socket is an input that is already fed by another output
        const busy = sim.isOutput(b) ? a : b, has = busy === a ? da[0] : db[0], extra = busy === a ? db[0] : da[0];
        toast('⚡ <b>Short circuit blocked.</b> ' + pinName(busy) + ' already gets its signal from <b>' + pinName(has) + '</b>. An input takes only <b>one</b> signal; adding ' + pinName(extra) + ' would short two outputs together.<br>' +
          '• Same signal to more inputs? Stacking is fine: start the new wire from ' + pinName(has) + ' or click its black plug.<br>' +
          '• Need both signals? Put them into a gate (AND / OR) first.<br>• Swapping the signal? Delete the old wire first.', 'bad', 9000);
      }
      return;
    }
    // a real stack of banana plugs tops out at about 4: beyond that, continue from a socket the signal already reaches
    const plugsOn = pin => allWires().filter(w => w.a === pin || w.b === pin).length;
    const full = [a, b].find(p => plugsOn(p) >= MAX_STACK);
    if (full) {
      SFX.bad();
      toast('🔌 <b>' + pinName(full) + '</b> already has ' + MAX_STACK + ' plugs stacked on it, as many as a real plug stack holds. ' +
        'Continue the chain from another socket that already carries this signal, like the junction dots in the manual\'s figures.', 'warn', 6500);
      return;
    }
    if (!da.length && !db.length) toast('Linked two inputs. They share a net, but nothing drives it yet (it reads 0). Add an output to drive it.', 'warn', 4200);
    const w = { a, b, color: G.color };
    G.wires.push(w); G.history.push({ add: w });
    SFX.plug();
    applyWires();
    const src = sim.isOutput(a) ? a : b, dst = src === a ? b : a;
    toast('Wire: ' + pinName(src) + ' → ' + pinName(dst), '', 1800);
  }

  function deleteWire(w) {
    if (!w || G.testing) return;
    if (w.locked) { toast('That grey wire is part of the lab kit (pre-wired) and can\'t be removed.', 'warn'); return; }
    G.wires = G.wires.filter(x => x !== w); G.history.push({ del: w });
    board.selectWire(null); SFX.unplug(); applyWires();
  }

  function undo() {
    const h = G.history.pop(); if (!h || G.testing) return;
    if (h.add) G.wires = G.wires.filter(x => x !== h.add);
    if (h.del) G.wires.push(h.del);
    if (h.set) G.wires = h.set;
    SFX.unplug(); applyWires();
  }

  function toggle(id) {
    if (G.testing) { toast('Wait for the test to finish.', 'warn'); return; }
    const c = G.sim.comps[id];
    if (c.type === 'button') {
      G.sim.set(id, 1); SFX.click(); hud();
      setTimeout(() => { G.sim.set(id, 0); SFX.click(); hud(); }, 230);
    } else { G.sim.set(id, c.state.v ? 0 : 1); SFX.click(); hud(); }
  }

  // ---------- checking (shared by Run Test and the self-test) ----------
  function expectedRows(L) {
    const c = L.check;
    const k = c.ins.length;
    const domain = c.domain || Array.from({ length: 1 << k }, (_, i) => i);
    const show = c.show || (domain.length <= 16 ? domain : domain.slice(0, 8));
    return { domain, show, k };
  }
  function readOut(sim, c) { return c.outs.map(p => sim.read(p)); }
  function fmtOut(c, v) { return c.display ? (segsToDigit(v) || 'blank') : v.join(''); }

  async function runCheck(L, sim, opt) {
    opt = opt || {};
    const c = L.check, rows = [];
    let hiddenFail = null;
    const delay = opt.delay || 0;
    if (c.kind === 'comb') {
      const { domain, show, k } = expectedRows(L);
      const setN = (n) => { const b = bits(n, k); c.ins.forEach((id, i) => { sim.comps[id].state.v = b[i]; }); sim.settle(); return b; };
      for (const n of show) {
        const b = setN(n);
        const exp = c.f(b), got = readOut(sim, c);
        const ok = exp.join('') === got.join('');
        rows.push({ ins: b, exp: fmtOut(c, exp), got: fmtOut(c, got), ok });
        if (opt.onRow) opt.onRow(rows, ok);
        if (delay) await sleep(delay);
      }
      for (const n of domain) {
        const b = setN(n);
        const exp = c.f(b), got = readOut(sim, c);
        if (exp.join('') !== got.join('')) { hiddenFail = { ins: b, exp: fmtOut(c, exp), got: fmtOut(c, got) }; break; }
      }
    } else {
      for (const comp of sim.order) if (comp.type === 'switch' || comp.type === 'button') comp.state.v = 0;
      sim.resetState();
      if (opt.onRow) opt.onRow(rows, true);
      for (const st of c.steps) {
        if (st.set) { for (const id in st.set) sim.comps[id].state.v = st.set[id]; sim.settle(); }
        if (st.pulse) { sim.set(st.pulse, 1); if (delay) await sleep(delay * 0.4); sim.set(st.pulse, 0); }
        if (st.expect) {
          const pins = Object.keys(st.expect);
          const exp = pins.map(p => st.expect[p]), got = pins.map(p => sim.read(p));
          const ok = exp.join('') === got.join('');
          rows.push({ label: st.label, exp: exp.join(''), got: got.join(''), ok, pins });
          if (opt.onRow) opt.onRow(rows, ok);
        }
        if (delay) await sleep(st.expect ? delay : delay * 0.5);
      }
    }
    const pass = !sim.shorts.length && rows.every(r => r.ok) && !hiddenFail && !skipped(L, sim).length;
    return { rows, hiddenFail, pass };
  }

  function diagnose() {
    const L = G.level, sim = G.sim, c = L.check, msgs = [];
    if (sim.shorts.length) msgs.push('⚡ Short circuit: ' + sim.shorts.map(s => s.map(pinName).join(' + ')).join('; '));
    const skip = skipped(L, sim);
    if (skip.length) msgs.push('Build <b>both</b> circuits: H0 and H1 each need their own gates. Not done yet: ' + skip.map(pinName).join(', ') + '.');
    const outs = c.kind === 'comb' ? c.outs : [...new Set(c.steps.flatMap(s => s.expect ? Object.keys(s.expect) : []))];
    for (const p of outs) if (!sim.netHasDriver(p)) msgs.push(pinName(p) + ' has no signal source. Wire an output to it.');
    const ins = c.kind === 'comb' ? c.ins : L.parts.filter(p => p.type === 'switch' || p.type === 'button').map(p => p.id);
    for (const id of ins) if (!sim.pinConnected(id + '.out')) msgs.push(partName(partOf(id)) + ' is not connected to anything.');
    for (const p of (L.requireWired || [])) if (!sim.pinConnected(p)) msgs.push(pinName(p) + ' is floating. Tie it to a level (L = 0).');
    for (const comp of sim.order) {
      const d = comp.def; if (!d.ins.length || !d.outs.length) continue;
      const used = d.outs.some(o => sim.pinConnected(comp.id + '.' + o));
      const floating = d.ins.filter(n => !sim.netHasDriver(comp.id + '.' + n));
      if (used && floating.length) msgs.push(pinName(comp.id + '.' + floating[0]) + (floating.length > 1 ? ' (and ' + (floating.length - 1) + ' more)' : '') + ' is floating (reads 0) but its output is used.');
    }
    return msgs;
  }

  async function runTest() {
    if (G.testing) return;
    const L = G.level;
    board.cancelPending();
    G.testing = true; setBusy(true);
    const before = G.sim.order.filter(x => x.type === 'switch').map(x => [x.id, x.state.v]);
    G.obs = { rows: [], done: false, diag: diagnose() };
    G.tab = 'task'; renderPane(); renderTabs();
    const res = await runCheck(L, G.sim, {
      delay: FAST ? 0 : (L.check.kind === 'seq' ? 420 : 380),
      onRow: (rows, ok) => { G.obs.rows = rows.slice(); renderObs(); hud(); if (rows.length) (ok ? SFX.tick : SFX.bad)(); },
    });
    if (L.check.kind === 'comb') { for (const [id, v] of before) G.sim.comps[id].state.v = v; G.sim.settle(); }
    G.obs.done = true; G.obs.pass = res.pass; G.obs.hidden = res.hiddenFail;
    G.testing = false; setBusy(false); G.justTested = true;
    const lp = LP(L.id);
    if (res.pass) {
      const first = !lp.board; lp.board = true; save();
      SFX.good(); confetti();
      toast('✅ <b>Circuit works!</b> ' + (first ? 'Board star earned. ' : '') + 'Next: fill in the <b>Tables</b> and the <b>Quiz</b>.', 'good', 4500);
    } else {
      const f = res.rows.find(r => !r.ok);
      toast('❌ Not yet. ' + (G.obs.diag[0] || (f ? 'Check the highlighted row.' : res.hiddenFail ? 'It fails a hidden case. See the Task panel.' : '')), 'bad', 5200);
    }
    renderPane(); renderLevels(); hud();
  }

  function setBusy(b) { ['#testBtn', '#solBtn', '#clearBtn', '#undoBtn', '#rstBtn'].forEach(s => $(s).disabled = b); $('#testBtn').textContent = b ? '⏳ Testing…' : '▶ Run Test'; }

  // ---------- HUD / status / tooltip ----------
  function hud() {
    const L = G.level, sim = G.sim; if (!L) return;
    const v = (x) => '<span class="v' + x + '">' + x + '</span>';
    const ins = L.parts.filter(p => ['switch', 'button'].includes(p.type)).map(p => '<span class="k">' + p.label + '</span>=' + v(sim.get(p.id)));
    const outs = [];
    for (const p of L.parts) {
      if (p.type === 'led') outs.push('<span class="k">' + p.label + '</span>=' + v(sim.read(p.id + '.in')));
      if (p.type === 'seg7') outs.push('<span class="k">display</span>=<span class="v1">' + (segsToDigit(sim.segValue(p.id)) || '–') + '</span>');
    }
    const ffs = L.parts.filter(p => p.type === 'jkff');
    let ffl = '';
    if (ffs.length > 1) { const q = ffs.slice().reverse().map(p => sim.comps[p.id].state.q).join(''); ffl = '<br><span class="k">Q3 Q2 Q1</span> = <span class="v1">' + q + '</span> (' + parseInt(q, 2) + ')'; }
    else if (ffs.length) ffl = '<br><span class="k">flip-flop Q</span> = ' + v(sim.comps[ffs[0].id].state.q);
    $('#hud').innerHTML = '<span class="k">IN </span> ' + ins.join(' ') + '<br><span class="k">OUT</span> ' + outs.join(' ') + ffl + (sim.shorts.length ? '<br><span style="color:var(--bad)">⚡ SHORT CIRCUIT</span>' : '');
  }

  function status() {
    const p = board.pending;
    $('#status').innerHTML = p ? '🔌 From <b>' + pinName(p) + '</b> → click a target socket · <kbd>Esc</kbd> cancels'
      : board.selectedWire ? 'Wire selected · <kbd>Del</kbd> or 🗑 to remove · right-click a wire deletes it'
        : 'Click a socket, then another socket, to plug in a jumper wire. Click switches to flip them.';
  }

  function tooltip(h, pos) {
    const t = $('#tip');
    if (!h || !pos) { t.style.display = 'none'; return; }
    let s = '';
    if (h.kind === 'pin') { const v = G.sim.read(h.pin); const con = G.sim.pinConnected(h.pin) || G.sim.isOutput(h.pin); s = pinName(h.pin) + ' · <b style="color:' + (v ? '#39ff88' : '#8b97a6') + '">' + (con ? v : 'floating') + '</b>'; }
    else if (h.kind === 'switch') { const p = partOf(h.id); s = partName(p) + ' · ' + (p.type === 'button' ? 'press for one clock pulse' : 'click to flip (now ' + G.sim.get(h.id) + ')'); }
    else if (h.kind === 'wire') s = (h.wire.locked ? 'Pre-wired: ' : 'Wire: ') + pinName(h.wire.a) + ' ↔ ' + pinName(h.wire.b) + (h.wire.locked ? '' : ' · click to select, right-click to delete');
    t.innerHTML = s; t.style.display = 'block';
    t.style.left = Math.min(window.innerWidth - t.offsetWidth - 8, pos.x + 14) + 'px'; t.style.top = (pos.y + 16) + 'px';
  }

  let toastN = 0;
  function toast(html, kind, ms) {
    const d = el('div', { class: 'toast ' + (kind || '') }, html);
    const box = $('#toast'); box.appendChild(d);
    while (box.children.length > 3) box.firstChild.remove();
    const n = ++toastN;
    setTimeout(() => d.remove(), ms || 2600);
    return n;
  }

  function confetti() {
    if (FAST) return;
    const st = $('#stage');
    for (let i = 0; i < 60; i++) {
      const c = el('div');
      const x = Math.random() * 100, dx = (Math.random() - 0.5) * 200, rot = Math.random() * 720;
      Object.assign(c.style, { position: 'absolute', left: x + '%', top: '-10px', width: '8px', height: '12px', background: COLORS[i % COLORS.length], zIndex: 15, pointerEvents: 'none', borderRadius: '2px', transition: 'transform 1.8s cubic-bezier(.2,.6,.4,1), opacity 1.8s' });
      st.appendChild(c);
      requestAnimationFrame(() => { c.style.transform = 'translate(' + dx + 'px,' + (st.clientHeight * (0.6 + Math.random() * 0.4)) + 'px) rotate(' + rot + 'deg)'; c.style.opacity = '0'; });
      setTimeout(() => c.remove(), 2000);
    }
  }

  // ---------- left: level list ----------
  function starsOf(L) { const p = LP(L.id); return [p.board, tablesDone(L), quizDone(L)]; }
  function renderLevels() {
    const nav = $('#levels'); nav.innerHTML = '<div class="lvhead">Experiments 1 → 11</div>';
    let total = 0;
    LEVELS.forEach((L, i) => {
      const s = starsOf(L); total += s.filter(Boolean).length;
      const st = ['Board', 'Tables', 'Quiz'].map((n, k) => (s[k] ? '<b>★</b>' : '☆') + n).join(' ');
      nav.appendChild(el('button', { class: 'lv' + (i === G.li ? ' on' : ''), onclick: () => loadLevel(i) }, '<div class="ex">' + L.exp + '</div><div class="tt">' + L.title + '</div><div class="st">' + st + '</div>'));
    });
    $('#stars').textContent = '★ ' + total + ' / ' + LEVELS.length * 3;
  }

  // ---------- right: tabs ----------
  function renderTabs() { document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === G.tab)); }
  function renderPane() {
    renderTabs();
    const pane = $('#pane'); pane.innerHTML = '';
    const L = G.level;
    pane.appendChild(el('div', { class: 'exp' }, L.exp + ' · ' + L.pages));
    pane.appendChild(el('h2', null, L.title));
    if (G.tab === 'task') renderTask(pane);
    if (G.tab === 'tables') renderTables(pane);
    if (G.tab === 'quiz') renderQuiz(pane);
    if (G.tab === 'key') renderKey(pane, L, true);
  }

  function renderTask(pane) {
    const L = G.level;
    pane.appendChild(el('div', { class: 'mute' }, '<b>Objective:</b> ' + L.objective));
    pane.appendChild(el('div', { class: 'card' }, L.story));
    pane.appendChild(el('h3', null, 'Theory'));
    pane.appendChild(el('ul', null, L.theory.map(t => '<li>' + t + '</li>').join('')));
    pane.appendChild(el('h3', null, 'Build steps'));
    pane.appendChild(el('ol', null, L.steps.map(t => '<li>' + t + '</li>').join('')));
    if (L.note) pane.appendChild(el('div', { class: 'card note' }, '📝 ' + L.note));
    const r = el('div', { class: 'row' });
    r.appendChild(el('button', { class: 'btn primary', onclick: runTest, 'data-ga-action': 'run-test-panel' }, '▶ Run Test'));
    r.appendChild(el('button', { class: 'btn', onclick: () => { G.tab = 'tables'; renderPane(); } }, 'Tables →'));
    pane.appendChild(r);
    pane.appendChild(el('div', { id: 'obs' }));
    renderObs();
    if (L.tips && L.tips.length) { pane.appendChild(el('h3', null, 'Tips')); pane.appendChild(el('ul', null, L.tips.map(t => '<li>' + t + '</li>').join(''))); }
    pane.appendChild(el('div', { class: 'mute', style: 'font-size:12px;margin-top:10px' }, 'Gold sockets = outputs, silver = inputs. A socket ring glows green when its signal is 1. A floating input reads 0 here, but on a real TTL board it often floats to 1, so wire every input.'));
  }

  function renderObs() {
    const box = document.getElementById('obs'); if (!box) return;
    const o = G.obs, L = G.level, c = L.check;
    if (!o) { box.innerHTML = LP(L.id).board ? '<div class="card good">★ You already passed this board test. Run it again any time.</div>' : ''; return; }
    let h = '<h3>Board observations ' + (o.done ? (o.pass ? '<span class="badge" style="color:var(--accent)">PASS</span>' : '<span class="badge" style="color:var(--bad)">FAIL</span>') : '<span class="badge">running…</span>') + '</h3><div class="scroll"><table class="lt obs"><tr>';
    if (c.kind === 'comb') {
      h += c.ins.map(id => '<th>' + partOf(id).label + '</th>').join('') + '<th>expected ' + (c.display ? 'digit' : c.outNames.join('')) + '</th><th>your board</th><th></th></tr>';
      o.rows.forEach((r, i) => { h += '<tr class="' + (i === o.rows.length - 1 && !o.done ? 'cur' : '') + '">' + r.ins.map(x => '<td>' + x + '</td>').join('') + '<td>' + r.exp + '</td><td class="' + (r.ok ? 'p' : 'f') + '">' + r.got + '</td><td>' + (r.ok ? '✓' : '✗') + '</td></tr>'; });
    } else {
      h += '<th>step</th><th>expected</th><th>board</th><th></th></tr>';
      o.rows.forEach((r) => { h += '<tr><td style="text-align:left">' + r.label + '</td><td>' + r.exp + '</td><td class="' + (r.ok ? 'p' : 'f') + '">' + r.got + '</td><td>' + (r.ok ? '✓' : '✗') + '</td></tr>'; });
      if (o.rows[0]) h += '<tr><td colspan="4" class="mute" style="text-align:left">Values are ' + o.rows[0].pins.map(pinName).join(', ') + '</td></tr>';
    }
    h += '</table></div>';
    if (o.done && o.hidden) h += '<div class="card bad">The shown rows pass, but it fails a hidden case: inputs ' + o.hidden.ins.join('') + ' should give ' + o.hidden.exp + ' and your board gives ' + o.hidden.got + '.</div>';
    if (o.done && !o.pass && o.diag.length) h += '<div class="card bad"><b>Diagnosis</b><ul>' + o.diag.slice(0, 6).map(d => '<li>' + d + '</li>').join('') + '</ul></div>';
    if (o.done && o.pass) h += '<div class="card good">✅ Every row matches. That is the result you should see on the real board.</div>';
    box.innerHTML = h;
    if (G.testing || G.justTested) { G.justTested = false; const rows = box.querySelectorAll('tr'); const tgt = o.done ? box : rows[rows.length - 1]; if (tgt && tgt.scrollIntoView) tgt.scrollIntoView({ block: 'nearest' }); }
  }

  // ---------- tables ----------
  const isBits = (opts) => opts.length === 2 && opts[0] === '0' && opts[1] === '1';
  function tableDone(L, T) { const e = (LP(L.id).entries[T.id]) || {}; return T.rows.every((row, r) => row.every((cell, ci) => typeof cell !== 'object' || e[r + '_' + ci] === cell.a)); }
  function tablesDone(L) { return L.tables.every(T => tableDone(L, T)); }

  function renderTables(pane) {
    const L = G.level;
    pane.appendChild(el('div', { class: 'mute' }, 'Fill in the blanks the way you would on your lab sheet. <b>Record from board</b> reads your circuit like a real lab session, <b>Check</b> grades you, and <b>Reveal</b> shows the answers.'));
    for (const T of L.tables) pane.appendChild(tableBlock(L, T));
  }

  function tableBlock(L, T) {
    const lp = LP(L.id); lp.entries[T.id] = lp.entries[T.id] || {};
    const ent = lp.entries[T.id];
    const wrap = el('div', { class: 'card' });
    wrap.appendChild(el('div', { style: 'font-weight:700;margin-bottom:4px' }, T.title + (tableDone(L, T) ? ' <span style="color:var(--gold)">★</span>' : '')));
    const sc = el('div', { class: 'scroll' }); const tb = el('table', { class: 'lt' });
    tb.appendChild(el('tr', null, T.head.map(h => '<th>' + h + '</th>').join('')));
    const cells = [];
    T.rows.forEach((row, r) => {
      const tr = el('tr');
      row.forEach((cell, ci) => {
        const td = el('td');
        if (typeof cell !== 'object') { td.className = 'given'; td.textContent = cell; }
        else {
          const k = r + '_' + ci;
          let ctl;
          if (isBits(cell.opts)) {
            ctl = el('button', { class: 'cell' }, ent[k] != null ? ent[k] : '·');
            ctl.onclick = () => { const cur = ent[k]; ent[k] = cur == null ? '0' : cur === '0' ? '1' : undefined; if (ent[k] === undefined) delete ent[k]; ctl.textContent = ent[k] != null ? ent[k] : '·'; ctl.className = 'cell'; save(); };
          } else {
            ctl = el('select', { class: 'cell' }, '<option value="">·</option>' + cell.opts.map(o => '<option' + (ent[k] === o ? ' selected' : '') + '>' + o + '</option>').join(''));
            ctl.onchange = () => { if (ctl.value) ent[k] = ctl.value; else delete ent[k]; ctl.className = 'cell'; save(); };
          }
          cells.push({ ctl, k, cell });
          td.appendChild(ctl);
        }
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    sc.appendChild(tb); wrap.appendChild(sc);
    const msg = el('div', { class: 'mute', style: 'font-size:13px' });
    const r = el('div', { class: 'row' });
    r.appendChild(el('button', { class: 'btn primary', onclick: () => {
      let ok = 0, empty = 0;
      for (const c of cells) { const v = ent[c.k]; if (v == null) { empty++; c.ctl.className = 'cell'; continue; } const good = v === c.cell.a; if (good) ok++; c.ctl.className = 'cell ' + (good ? 'ok' : 'no'); }
      const all = cells.length;
      msg.innerHTML = ok === all ? '<b style="color:var(--accent)">All ' + all + ' correct! ★</b>' : ok + ' / ' + all + ' correct' + (empty ? ', ' + empty + ' empty' : '') + '.';
      if (ok === all) { SFX.good(); renderLevels(); } else SFX.bad();
    } }, 'Check'));
    if (T.rec) r.appendChild(el('button', { class: 'btn', onclick: () => recordFromBoard(L, T, cells, ent, msg) }, '🔬 Record from board'));
    r.appendChild(el('button', { class: 'btn', onclick: () => { for (const c of cells) { ent[c.k] = c.cell.a; if (c.ctl.tagName === 'SELECT') c.ctl.value = c.cell.a; else c.ctl.textContent = c.cell.a; c.ctl.className = 'cell rev'; } save(); msg.textContent = 'Answers revealed. Study them, then clear and try from memory.'; } }, 'Reveal'));
    r.appendChild(el('button', { class: 'btn', onclick: () => { for (const c of cells) { delete ent[c.k]; if (c.ctl.tagName === 'SELECT') c.ctl.value = ''; else c.ctl.textContent = '·'; c.ctl.className = 'cell'; } save(); msg.textContent = ''; renderLevels(); } }, 'Clear'));
    wrap.appendChild(r); wrap.appendChild(msg);
    return wrap;
  }

  function recordFromBoard(L, T, cells, ent, msg) {
    if (G.testing) return;
    const sim = G.sim, rec = T.rec;
    const before = sim.order.filter(x => x.type === 'switch').map(x => [x.id, x.state.v]);
    if (rec.preset) for (const id in rec.preset) sim.comps[id].state.v = rec.preset[id];
    T.rows.forEach((row, r) => {
      rec.ins.forEach((id, i) => { sim.comps[id].state.v = Number(row[i]); });
      sim.settle();
      for (const ci in rec.outs) {
        const src = rec.outs[ci];
        const v = src.startsWith('seg:') ? (segsToDigit(sim.segValue(src.slice(4))) || '') : String(sim.read(src));
        const k = r + '_' + ci;
        if (v === '' || v === '?') delete ent[k]; else ent[k] = v;
      }
    });
    for (const [id, v] of before) sim.comps[id].state.v = v; sim.settle();
    save();
    for (const c of cells) { const v = ent[c.k]; if (c.ctl.tagName === 'SELECT') c.ctl.value = v || ''; else c.ctl.textContent = v != null ? v : '·'; c.ctl.className = 'cell'; }
    msg.innerHTML = 'Recorded what <b>your circuit</b> outputs. Press <b>Check</b>: if anything is wrong, the circuit is wrong too.';
    SFX.tick(); hud();
  }

  // ---------- quiz ----------
  function quizDone(L) { const q = LP(L.id).quiz; return L.mcq.every((m, i) => q[i] === m.ans); }
  function renderQuiz(pane) {
    const L = G.level, lp = LP(L.id);
    pane.appendChild(el('div', { class: 'mute' }, 'Questions from the manual\'s Exercise section (plus a few checks). Pick an answer to see why it\'s right or wrong.'));
    L.mcq.forEach((m, i) => {
      const box = el('div', { class: 'q card' });
      box.appendChild(el('div', { class: 'qq' }, (i + 1) + '. ' + m.q));
      const picked = lp.quiz[i];
      m.opts.forEach((o, k) => {
        const b = el('button', { class: 'opt' + (picked != null ? (k === m.ans ? ' right' : k === picked ? ' wrong' : '') : '') }, o);
        if (picked != null) b.disabled = true;
        b.onclick = () => { lp.quiz[i] = k; save(); (k === m.ans ? SFX.good : SFX.bad)(); renderPane(); renderLevels(); };
        box.appendChild(b);
      });
      if (picked != null) box.appendChild(el('div', { class: 'why' }, (picked === m.ans ? '✅ Correct. ' : '❌ Answer: <b>' + m.opts[m.ans] + '</b>. ') + m.why));
      pane.appendChild(box);
    });
    const done = quizDone(L);
    pane.appendChild(el('div', { class: 'row' }, ''));
    const r = pane.lastChild;
    if (done) r.appendChild(el('span', { style: 'color:var(--gold);font-weight:700' }, '★ Quiz star earned'));
    r.appendChild(el('button', { class: 'btn', onclick: () => { lp.quiz = {}; save(); renderPane(); renderLevels(); } }, '↺ Retry quiz'));
  }

  // ---------- answer key ----------
  function keyHTML(L) {
    let h = '';
    if (L.note) h += '<div class="card note">📝 ' + L.note + '</div>';
    h += '<div class="card"><b>Circuit:</b> ' + L.steps.join(' ') + '</div>';
    for (const T of L.tables) {
      h += '<div style="font-weight:700;margin-top:10px">' + T.title + '</div><div class="scroll"><table class="lt"><tr>' + T.head.map(x => '<th>' + x + '</th>').join('') + '</tr>';
      for (const row of T.rows) h += '<tr>' + row.map(c => typeof c === 'object' ? '<td style="color:var(--gold);font-weight:700">' + c.a + '</td>' : '<td class="given">' + c + '</td>').join('') + '</tr>';
      h += '</table></div>';
    }
    h += '<div style="font-weight:700;margin-top:12px">Multiple choice</div><ol>';
    for (const m of L.mcq) h += '<li>' + m.q + '<br><b style="color:var(--accent)">' + m.opts[m.ans] + '</b> <span class="mute">· ' + m.why + '</span></li>';
    h += '</ol>';
    return h;
  }
  function renderKey(pane, L) {
    pane.appendChild(el('div', { class: 'mute' }, 'Solved answers for this experiment. Rows follow the manual\'s printed order. The full sheet is under 📖 Answer Sheet.'));
    pane.appendChild(el('div', null, keyHTML(L)));
  }

  // ---------- modals ----------
  function modal(html) { $('#modalBox').innerHTML = '<button class="btn x" id="mx">✕</button>' + html; $('#modal').style.display = 'flex'; $('#mx').onclick = closeModal; }
  function closeModal() { $('#modal').style.display = 'none'; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  function answerSheet() {
    let h = '<h2>📖 DLD Lab Manual: solved answers, Experiments 1 → 11</h2><div class="mute">The same answers are in ANSWERS.md next to the game folder.</div>';
    for (const L of LEVELS) h += '<h3 style="margin-top:22px;border-top:1px solid var(--line);padding-top:12px">' + L.exp + ' · ' + L.title + ' <span class="mute">(' + L.pages + ')</span></h3>' + keyHTML(L);
    modal(h);
  }
  function help() {
    modal('<h2>How to play</h2>' +
      '<p>Each level is one experiment from your lab manual (1 → 11). Build the circuit on the 3D trainer board, run the test, then fill in the lab tables and the quiz. Every level earns 3 stars: <b>Board · Tables · Quiz</b>.</p>' +
      '<h3>Wiring</h3><ul><li><b>Click a socket</b>, then <b>click another socket</b> to plug in a jumper wire. Pick the wire colour in the toolbar.</li><li>Gold sockets are <b>outputs</b>, silver sockets are <b>inputs</b>. One output can feed many inputs, but two outputs on one wire = short circuit (blocked).</li><li>Click a wire to select it, then press <kbd>Del</kbd> or 🗑. <b>Right-click</b> a wire deletes it straight away. <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes.</li><li>A wire glows, with travelling sparks, while it carries a <b>1</b>.</li></ul>' +
      '<h3>Board</h3><ul><li>Click a <b>switch</b> to flip it (H = 1, L = 0). Click the red <b>push button</b> for one clock pulse.</li><li>Drag to rotate, right-drag (or <kbd>Shift</kbd>+drag) to pan, scroll or pinch to zoom. <kbd>T</kbd> = top view, <kbd>R</kbd> = reset view.</li></ul>' +
      '<h3>Exam tips</h3><ul><li>Grey wires are pre-wired parts of the kit, so you only build the part that teaches the idea.</li><li>💡 Solution auto-wires the reference circuit, so you can study it, then clear and try again.</li><li>📖 Answer Sheet has every solved table and MCQ for revision.</li></ul>' +
      '<div class="row"><button class="btn primary" id="hgo">Start wiring</button></div>');
    $('#hgo').onclick = closeModal;
  }

  // ---------- toolbar / keys ----------
  const sw = $('#swatches');
  COLORS.forEach((c, i) => { const b = el('button', { class: 'sw' + (i === 0 ? ' on' : ''), title: 'Wire colour', style: 'background:' + c }); b.onclick = () => { G.color = c; board.color = c; document.querySelectorAll('.sw').forEach(x => x.classList.remove('on')); b.classList.add('on'); }; sw.appendChild(b); });
  $('#delBtn').onclick = () => deleteWire(board.selectedWire);
  $('#undoBtn').onclick = undo;
  $('#clearBtn').onclick = () => { if (!G.wires.length) return; G.history.push({ set: G.wires.slice() }); G.wires = []; board.selectWire(null); applyWires(); toast('Your wires were removed (Undo brings them back).'); };
  $('#solBtn').onclick = () => {
    G.history.push({ set: G.wires.slice() });
    G.wires = G.level.solution.map(([a, b], i) => ({ a, b, color: COLORS[i % COLORS.length] }));
    applyWires(); G.sim.resetState(); hud(); SFX.plug();
    toast('💡 Reference circuit wired. Study it, flip the switches, then <b>Clear</b> and build it yourself. <b>Undo</b> brings your own wiring back.', '', 4500);
  };
  $('#topBtn').onclick = () => board.topView();
  $('#viewBtn').onclick = () => board.resetView();
  $('#rstBtn').onclick = () => { G.sim.resetState(); hud(); toast('Power-cycled: all flip-flops reset to Q = 0.'); };
  $('#testBtn').onclick = runTest;
  $('#keyBtn').onclick = answerSheet;
  $('#helpBtn').onclick = help;
  $('#menuBtn').onclick = () => $('#levels').classList.toggle('open');
  const setMute = () => { $('#muteBtn').textContent = prog.muted ? '🔇' : '🔊'; };
  $('#muteBtn').onclick = () => { prog.muted = !prog.muted; save(); setMute(); };
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { G.tab = b.dataset.tab; renderPane(); });
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { board.cancelPending(); board.selectWire(null); closeModal(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && board.selectedWire) { e.preventDefault(); deleteWire(board.selectedWire); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
    else if (e.key === 't' || e.key === 'T') board.topView();
    else if (e.key === 'r' || e.key === 'R') board.resetView();
  });

  // ---------- main loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    board.sync(G.sim, dt);
    board.render(dt);
    requestAnimationFrame(frame);
  }

  // ---------- self-test: reference wiring must pass every check and match every recorded table ----------
  window.LogicLabSelfTest = async function () {
    const out = [];
    for (const L of LEVELS) {
      const sim = new Circuit(L.parts);
      sim.setWires([...L.prewired, ...L.solution].map(([a, b]) => ({ a, b })));
      const bad = [...L.prewired, ...L.solution].flat().filter(p => !sim.hasPin(p));
      const res = await runCheck(L, sim, {});
      let tableErr = 0;
      for (const T of L.tables) {
        if (!T.rec) continue;
        if (T.rec.preset) for (const id in T.rec.preset) sim.comps[id].state.v = T.rec.preset[id];
        T.rows.forEach((row, r) => {
          T.rec.ins.forEach((id, i) => { sim.comps[id].state.v = Number(row[i]); }); sim.settle();
          for (const ci in T.rec.outs) { const src = T.rec.outs[ci]; const v = src.startsWith('seg:') ? segsToDigit(sim.segValue(src.slice(4))) : String(sim.read(src)); if (v !== row[ci].a) tableErr++; }
        });
      }
      // an empty board must NOT pass
      const empty = new Circuit(L.parts); empty.setWires(L.prewired.map(([a, b]) => ({ a, b })));
      const er = await runCheck(L, empty, {});
      // counters: reset after k pulses must give 000, and the test must still pass
      let resetErr = 0;
      if (L.check.resetFirst) {
        for (let k = 1; k <= 7; k++) {
          const s2 = new Circuit(L.parts); s2.setWires([...L.prewired, ...L.solution].map(([a, b]) => ({ a, b })));
          for (let i = 0; i < k; i++) s2.pulse('S0');
          s2.resetState();
          if (s2.order.some(c => c.type === 'jkff' && (c.state.q !== 0 || c.out.Q !== 0))) resetErr++;
          if (!(await runCheck(L, s2, {})).pass) resetErr++;
        }
      }
      out.push({ level: L.id, resetErr, pass: res.pass, failedRows: res.rows.filter(r => !r.ok).length, hidden: !!res.hiddenFail, tableErr, badPins: bad, emptyBoardPasses: er.pass, shorts: sim.shorts.length });
    }
    return out;
  };

  // ---------- Game-Anything browser API (window.__GA__) ----------
  window.__GA__ = {
    version: 1,
    reset() { G.wires = []; applyWires(); G.sim.resetState(); return this.state(); },
    state() { return { level: G.level.id, wires: G.wires.map(w => [w.a, w.b]), switches: Object.fromEntries(G.sim.order.filter(c => c.type === 'switch' || c.type === 'button').map(c => [c.id, c.state.v])), boardPassed: !!LP(G.level.id).board, shorts: G.sim.shorts.length }; },
    status() { return LP(G.level.id).board ? 'won' : 'playing'; },
    legalActions() {
      const acts = G.level.solution.filter(([a, b]) => !G.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))).map(([a, b]) => ({ id: 'wire-' + a + '-' + b, type: 'wire' }));
      G.level.parts.filter(p => p.type === 'switch' || p.type === 'button').forEach(p => acts.push({ id: 'toggle-' + p.id, type: 'toggle' }));
      acts.push({ id: 'run-test', type: 'test' }); acts.push({ id: 'idle', idle: true, input: { kind: 'time', everyMs: 1000 } });
      return acts;
    },
    step(a) { const id = typeof a === 'string' ? a : a.id; if (id.startsWith('wire-')) { const [p, q] = id.slice(5).split(/-(?=[A-Za-z0-9]+\.)/); connect(p, q); } else if (id.startsWith('toggle-')) toggle(id.slice(7)); else if (id === 'run-test') runTest(); return this.state(); },
    progress() { const s = G.level.solution; return s.filter(([a, b]) => G.sim.netOf[a] === G.sim.netOf[b]).length / s.length; },
    snapshot() { return JSON.parse(JSON.stringify({ li: G.li, wires: G.wires })); },
    restore(s) { loadLevel(s.li); G.wires = s.wires; applyWires(); },
    actionTags() { return []; },
    phase() { return G.level.id; },
  };

  // ---------- boot ----------
  setMute();
  const startLevel = (() => { const m = location.search.match(/[?&]level=([^&]+)/); if (m) { const i = LEVELS.findIndex(L => L.id === decodeURIComponent(m[1])); if (i >= 0) return i; } 
    // Saves made before Experiments 1–5 were added hold a list position, counted from Experiment 6
    if (typeof prog.last === 'number') return Math.min(LEVELS.findIndex(L => L.id === '6') + prog.last, LEVELS.length - 1);
    return Math.max(0, LEVELS.findIndex(L => L.id === prog.last)); })();
  loadLevel(startLevel);
  requestAnimationFrame(frame);
  if (!prog.seenHelp) { prog.seenHelp = true; save(); help(); }
  window.__LL = { board, G };
  window.__GA_READY__ = true;
})();
