// Run: node --test tests/
// Every level's reference wiring must be something a player can really plug in, and must give the right outputs.
const test = require('node:test');
const assert = require('node:assert/strict');
require('../sim.js');
require('../levels.js');
const { LogicSim: { Circuit }, LEVELS, LevelUtil } = globalThis;
const { bits } = LevelUtil;

const MAX_STACK = 4; // same limit as game.js
const wire = ([a, b]) => ({ a, b });
const setInputs = (sim, ids, values) => { ids.forEach((id, i) => { sim.comps[id].state.v = values[i]; }); sim.settle(); };

function combPasses(level, wires) {
  const c = level.check;
  const sim = new Circuit(level.parts);
  sim.setWires(wires.map(wire));
  const rows = c.domain || Array.from({ length: 1 << c.ins.length }, (_, i) => i);
  return rows.every((n) => {
    const v = bits(n, c.ins.length);
    setInputs(sim, c.ins, v);
    return c.outs.map((p) => sim.read(p)).join('') === c.f(v).join('');
  });
}

test('levels cover Experiments 1 to 11 in manual order, with unique ids', () => {
  const ids = LEVELS.map((l) => l.id);
  assert.deepEqual(ids, ['1.1', '1.2', '1.3', '1.4', '1.5', '2.1', '2.2', '2.3', '2.4', '3.1A', '3.1B', '3.2A', '3.2B', '3.3A', '3.3B', '4.1', '4.2', '4.3', '4.4', '4.7',
    '5.1A', '5.1B', '5.2A', '5.2B', '6', '6E', '7', '8.1A', '8.1B', '8.2', '9.1', '9.2', '10', '11U', '11D']);
});

for (const L of LEVELS) {
  test(`${L.id} ${L.title}: solution can be plugged in wire by wire`, () => {
    const sim = new Circuit(L.parts);
    const placed = [];
    const plugs = {};
    for (const [a, b] of [...L.prewired, ...L.solution]) {
      assert.ok(sim.hasPin(a) && sim.hasPin(b), `unknown pin in ${a} - ${b}`);
      assert.notEqual(sim.netOf[a], sim.netOf[b], `useless wire ${a} - ${b}`);
      placed.push(wire([a, b]));
      sim.setWires(placed);
      assert.equal(sim.shorts.length, 0, `short circuit at ${a} - ${b}`);
      for (const p of [a, b]) assert.ok((plugs[p] = (plugs[p] || 0) + 1) <= MAX_STACK, `too many plugs on ${p}`);
    }
    for (const c of sim.order) for (const i of c.def.ins) {
      const used = c.def.outs.some((o) => sim.pinConnected(`${c.id}.${o}`));
      if (used) assert.ok(sim.netHasDriver(`${c.id}.${i}`), `floating input ${c.id}.${i}`);
    }
  });

  test(`${L.id}: quiz answers and table cells are selectable`, () => {
    for (const m of L.mcq) assert.ok(m.opts[m.ans], m.q);
    for (const T of L.tables) for (const row of T.rows) {
      assert.equal(row.length, T.head.length, T.title);
      for (const cell of row) if (typeof cell === 'object') assert.ok(cell.opts.includes(cell.a), T.title);
    }
  });

  if (L.check.kind !== 'comb') continue;
  test(`${L.id}: solution passes, unfinished board fails, tables match board`, () => {
    const full = [...L.prewired, ...L.solution];
    assert.ok(combPasses(L, full));
    assert.ok(!combPasses(L, L.prewired));
    const sim = new Circuit(L.parts);
    sim.setWires(full.map(wire));
    for (const T of L.tables.filter((t) => t.rec)) {
      for (const [id, v] of Object.entries(T.rec.preset || {})) sim.comps[id].state.v = v;
      for (const row of T.rows) {
        setInputs(sim, T.rec.ins, row.map(Number));
        for (const [col, src] of Object.entries(T.rec.outs)) if (!src.startsWith('seg:')) assert.equal(String(sim.read(src)), row[col].a, T.title);
      }
    }
  });
}

test('law levels reject the shortcut of feeding both LEDs from one side', () => {
  const both = LEVELS.filter((l) => l.buildBoth);
  assert.deepEqual(both.map((l) => l.id), ['3.1A', '3.1B', '3.2A', '3.2B', '3.3A', '3.3B']);
  for (const L of both) {
    const sim = new Circuit(L.parts);
    sim.setWires(L.solution.map(wire));
    assert.deepEqual(LevelUtil.skipped(L, sim), [], `${L.id} solution`);
    const h0 = L.solution.find(([, b]) => b === 'H0.in')[0];
    const cheat = [...L.solution.filter(([, b]) => b !== 'H1.in'), [h0, 'H1.in']];
    assert.ok(combPasses(L, cheat), `${L.id}: truth table alone cannot see it`);
    sim.setWires(cheat.map(wire));
    assert.notDeepEqual(LevelUtil.skipped(L, sim), [], `${L.id} shortcut`);
  }
});

test('Fig 1.1 to 1.5 are one gate per board on LED H0, as drawn in the manual', () => {
  for (const [id, type] of [['1.1', 'and2'], ['1.2', 'or2'], ['1.3', 'not1'], ['1.4', 'nand2'], ['1.5', 'xor2']]) {
    const parts = LEVELS.find((l) => l.id === id).parts.filter((p) => p.type !== 'switch');
    assert.deepEqual(parts.map((p) => p.type), [type, 'led'], id);
    assert.equal(parts[1].id, 'H0', id);
  }
});

test('Fig 2.1 to 2.4 and Fig 4.1 to 4.7 are one circuit per board on LED H0', () => {
  for (const id of ['2.1', '2.2', '2.3', '2.4', '4.1', '4.2', '4.3', '4.4', '4.7']) {
    const L = LEVELS.find((l) => l.id === id);
    assert.ok(L.exp.includes(`Fig ${id}`), id);
    assert.deepEqual(L.parts.filter((p) => p.type === 'led').map((p) => p.id), ['H0'], id);
  }
});
