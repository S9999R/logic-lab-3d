/* Logic Lab 3D — circuit simulator (no DOM).
 * Pins are "compId.pinName". Wires join pins into nets (union-find).
 * A net has at most one driver (an output pin). Two drivers = short circuit.
 * Floating inputs read 0 (LOW). Iterates to a fixed point; JK flip-flops act on the FALLING edge.
 */
(function (global) {
  'use strict';

  const BCD7 = { // Table 7.1 of the lab manual (a b c d e f g)
    0: [1,1,1,1,1,1,0], 1: [0,1,1,0,0,0,0], 2: [1,1,0,1,1,0,1], 3: [1,1,1,1,0,0,1], 4: [0,1,1,0,0,1,1],
    5: [1,0,1,1,0,1,1], 6: [1,0,1,1,1,1,1], 7: [1,1,1,0,0,0,0], 8: [1,1,1,1,1,1,1], 9: [1,1,1,1,0,1,1],
  };
  const SEGS = ['a','b','c','d','e','f','g'];

  // Pin layout per component type: ins / outs (names). Geometry lives in board3d.js.
  const TYPES = {
    switch: { ins: [], outs: ['out'] },
    button: { ins: [], outs: ['out'] },
    railH:  { ins: [], outs: ['out'] },
    railL:  { ins: [], outs: ['out'] },
    led:    { ins: ['in'], outs: [] },
    and2:   { ins: ['a','b'], outs: ['y'], op: 'and' },
    or2:    { ins: ['a','b'], outs: ['y'], op: 'or' },
    xor2:   { ins: ['a','b'], outs: ['y'], op: 'xor' },
    nand2:  { ins: ['a','b'], outs: ['y'], op: 'nand' },
    nor2:   { ins: ['a','b'], outs: ['y'], op: 'nor' },
    not1:   { ins: ['a'], outs: ['y'], op: 'not' },
    and3:   { ins: ['a','b','c'], outs: ['y'], op: 'and' },
    and4:   { ins: ['a','b','c','d'], outs: ['y'], op: 'and' },
    or3:    { ins: ['a','b','c'], outs: ['y'], op: 'or' },
    or8:    { ins: ['i0','i1','i2','i3','i4','i5','i6','i7'], outs: ['y'], op: 'or' },
    fa:     { ins: ['A','B','Cin'], outs: ['S','Cout'] },
    dec38:  { ins: ['A2','A1','A0'], outs: ['D0','D1','D2','D3','D4','D5','D6','D7'] },
    bcd7:   { ins: ['D3','D2','D1','D0'], outs: SEGS.slice() },
    seg7:   { ins: SEGS.slice(), outs: [] },
    jkff:   { ins: ['J','C','K'], outs: ['Q','Qn'] },
  };

  function gateOp(op, v) {
    switch (op) {
      case 'and': return v.every(x => x) ? 1 : 0;
      case 'or': return v.some(x => x) ? 1 : 0;
      case 'xor': return v.reduce((a, b) => a ^ b, 0);
      case 'nand': return v.every(x => x) ? 0 : 1;
      case 'nor': return v.some(x => x) ? 0 : 1;
      case 'not': return v[0] ? 0 : 1;
    }
    return 0;
  }

  class Circuit {
    constructor(parts) {
      this.comps = {};
      this.order = [];
      for (const p of parts) {
        const t = TYPES[p.type];
        if (!t) throw new Error('unknown part type ' + p.type);
        const c = { id: p.id, type: p.type, def: t, out: {}, state: { v: p.value ? 1 : 0, q: 0, prevC: 0 } };
        for (const o of t.outs) c.out[o] = 0;
        this.comps[p.id] = c;
        this.order.push(c);
      }
      this.wires = [];
      this.netOf = {};
      this.netVal = {};
      this.netInfo = {};
      this.shorts = [];
      this.rebuild();
    }

    isOutput(pin) {
      const [cid, name] = pin.split('.');
      const c = this.comps[cid];
      return !!c && c.def.outs.includes(name);
    }
    hasPin(pin) {
      const [cid, name] = pin.split('.');
      const c = this.comps[cid];
      return !!c && (c.def.outs.includes(name) || c.def.ins.includes(name));
    }
    allPins() {
      const r = [];
      for (const c of this.order) { for (const i of c.def.ins) r.push(c.id + '.' + i); for (const o of c.def.outs) r.push(c.id + '.' + o); }
      return r;
    }

    setWires(wires) { this.wires = wires.slice(); this.rebuild(); }

    rebuild() {
      const parent = {};
      const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
      for (const p of this.allPins()) parent[p] = p;
      for (const w of this.wires) {
        if (!(w.a in parent) || !(w.b in parent)) continue;
        const ra = find(w.a), rb = find(w.b);
        if (ra !== rb) parent[ra] = rb;
      }
      this.netOf = {};
      const info = {};
      for (const p of Object.keys(parent)) {
        const r = find(p);
        this.netOf[p] = r;
        if (!info[r]) info[r] = { pins: [], drivers: [] };
        info[r].pins.push(p);
        if (this.isOutput(p)) info[r].drivers.push(p);
      }
      this.netInfo = info;
      this.shorts = Object.values(info).filter(n => n.drivers.length > 1).map(n => n.drivers);
      this.settle();
    }

    pinConnected(pin) { const n = this.netInfo[this.netOf[pin]]; return !!n && n.pins.length > 1; }
    netHasDriver(pin) { const n = this.netInfo[this.netOf[pin]]; return !!n && n.drivers.length > 0; }

    computeNets() {
      for (const r in this.netInfo) {
        const n = this.netInfo[r];
        if (n.drivers.length === 1) {
          const [cid, name] = n.drivers[0].split('.');
          this.netVal[r] = this.comps[cid].out[name];
        } else if (n.drivers.length > 1) {
          // short circuit: LOW wins (like a TTL output pulling down) — flagged to the player
          let v = 1;
          for (const d of n.drivers) { const [cid, name] = d.split('.'); v &= this.comps[cid].out[name]; }
          this.netVal[r] = v;
        } else this.netVal[r] = 0; // floating reads LOW in this simulator
      }
    }

    read(pin) { return this.netVal[this.netOf[pin]] || 0; }

    settle() {
      for (let iter = 0; iter < 64; iter++) {
        this.computeNets();
        let changed = false;
        const next = [];
        for (const c of this.order) {
          const inp = (n) => this.read(c.id + '.' + n);
          const o = {};
          const d = c.def;
          switch (c.type) {
            case 'switch': case 'button': o.out = c.state.v; break;
            case 'railH': o.out = 1; break;
            case 'railL': o.out = 0; break;
            case 'fa': {
              const a = inp('A'), b = inp('B'), ci = inp('Cin');
              o.S = a ^ b ^ ci; o.Cout = (a & b) | ((a ^ b) & ci); break;
            }
            case 'dec38': {
              const n = inp('A2') * 4 + inp('A1') * 2 + inp('A0');
              for (let k = 0; k < 8; k++) o['D' + k] = k === n ? 1 : 0; break;
            }
            case 'bcd7': {
              const n = inp('D3') * 8 + inp('D2') * 4 + inp('D1') * 2 + inp('D0');
              const s = BCD7[n] || [0,0,0,0,0,0,0]; // 10–15: don't care → blank
              SEGS.forEach((k, i) => o[k] = s[i]); break;
            }
            case 'jkff': {
              const clk = inp('C');
              let q = c.state.q;
              if (!this.resetting && c.state.prevC === 1 && clk === 0) { // falling edge
                const j = inp('J'), k = inp('K');
                if (j && !k) q = 1; else if (!j && k) q = 0; else if (j && k) q = q ? 0 : 1;
              }
              next.push([c, clk, q]);
              o.Q = q; o.Qn = q ? 0 : 1; break;
            }
            default:
              if (d.op) o.y = gateOp(d.op, d.ins.map(inp));
          }
          for (const k of d.outs) { if (c.out[k] !== o[k]) { changed = true; } }
          c._next = o;
        }
        for (const c of this.order) { if (c._next) { c.out = c._next; c._next = null; } }
        for (const [c, clk, q] of next) { if (c.state.q !== q) changed = true; c.state.q = q; c.state.prevC = clk; }
        if (!changed) { this.computeNets(); return iter; }
      }
      this.computeNets();
      return 64;
    }

    set(id, v) { const c = this.comps[id]; if (!c) return; c.state.v = v ? 1 : 0; this.settle(); }
    get(id) { const c = this.comps[id]; return c ? c.state.v : 0; }
    resetState() {
      // Clear Q AND the driven outputs together, settle with edge detection off,
      // then sample the real clock levels so no false falling edge is seen.
      for (const c of this.order) {
        if (c.type === 'button') c.state.v = 0;
        if (c.type === 'jkff') { c.state.q = 0; c.out.Q = 0; c.out.Qn = 1; }
      }
      this.resetting = true; this.settle(); this.resetting = false;
      for (const c of this.order) if (c.type === 'jkff') c.state.prevC = this.read(c.id + '.C');
      this.settle();
    }
    pulse(id) { this.set(id, 1); this.set(id, 0); }
    segValue(id) { return SEGS.map(s => this.read(id + '.' + s)); }
  }

  function segsToDigit(s) {
    const k = s.join('');
    for (const d in BCD7) if (BCD7[d].join('') === k) return String(d);
    return s.some(x => x) ? '?' : '';
  }

  global.LogicSim = { Circuit, TYPES, BCD7, SEGS, segsToDigit };
})(typeof window !== 'undefined' ? window : globalThis);
