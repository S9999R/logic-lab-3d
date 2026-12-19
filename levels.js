/* Logic Lab 3D — level data, taken from the DLD Lab Manual (Experiments 6–11).
 * Board coordinates: x left→right (-13..13), z top→bottom (-8..8) as seen from the default camera.
 * Table cells: plain value = printed in the manual; {a, opts} = blank the student fills in.
 */
(function (global) {
  'use strict';
  const bits = (n, k) => Array.from({ length: k }, (_, i) => (n >> (k - 1 - i)) & 1);
  const A = (v, opts) => ({ a: String(v), opts: opts || ['0', '1'] });
  const DIGITS = ['0','1','2','3','4','5','6','7','8','9'];
  const LETTERS = ['A','b','C','d','E','F','H','L','P','U'];
  const SEG7 = global.LogicSim.BCD7;
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  // ---------- Experiment 6 ----------
  const vote = (a, b, c) => a & (b | c);
  const maj = (a, b, c) => (a & b) | (a & c) | (b & c);

  const L6A = {
    id: '6', exp: 'Experiment 6', title: 'Committee Vote (supervisor veto)', pages: 'manual p. 40–43',
    objective: 'Design a combinational logic circuit from a word problem.',
    story: 'A graduation committee has 3 members. A student passes only if the <b>supervisor</b> AND <b>at least one</b> of the other two vote yes. Build the circuit that lights LED <b>H0</b> when the student passes.',
    theory: [
      'Design steps: count inputs/outputs → write the truth table → simplify (K-map) → draw the logic diagram.',
      'Inputs: <b>A</b> = supervisor (S0), <b>B</b> (S1), <b>C</b> (S2). Output <b>Q</b> on LED H0.',
      'From the K-map: <b>Q = AB + AC</b> = A(B + C). With two-input gates only: 2 AND + 1 OR.',
    ],
    steps: ['Wire S0, S1, S2 into two AND gates to make A·B and A·C.', 'OR the two AND outputs together.', 'Send the OR output to LED H0, then press <b>Run Test</b>.'],
    note: 'The manual never says which input is the supervisor; this game (and the answer key) uses A = supervisor.',
    parts: [
      { id: 'S0', type: 'switch', x: -9, z: 6, label: 'S0', sub: 'A · supervisor' },
      { id: 'S1', type: 'switch', x: -6, z: 6, label: 'S1', sub: 'B' },
      { id: 'S2', type: 'switch', x: -3, z: 6, label: 'S2', sub: 'C' },
      { id: 'G1', type: 'and2', x: -2, z: -5, label: 'AND' },
      { id: 'G2', type: 'and2', x: -2, z: -1.6, label: 'AND' },
      { id: 'G3', type: 'and2', x: -2, z: 1.8, label: 'AND' },
      { id: 'G4', type: 'or2', x: 4, z: -3.3, label: 'OR' },
      { id: 'G5', type: 'or2', x: 4, z: 0.2, label: 'OR' },
      { id: 'G6', type: 'not1', x: 4, z: 3.6, label: 'NOT' },
      { id: 'H0', type: 'led', x: 10, z: -3.3, label: 'H0', sub: 'Q (pass)' },
    ],
    prewired: [],
    solution: [['S0.out','G1.a'],['S1.out','G1.b'],['S0.out','G2.a'],['S2.out','G2.b'],['G1.y','G4.a'],['G2.y','G4.b'],['G4.y','H0.in']],
    check: { kind: 'comb', ins: ['S0','S1','S2'], outs: ['H0.in'], outNames: ['Q'], f: (v) => [vote(v[0], v[1], v[2])] },
    tables: [
      { id: 't61', title: 'Table 6.1 (Logisim) = Table 6.2 (board)', head: ['A','B','C','Q'],
        rows: range(8).map(n => [...bits(n, 3), A(vote(...bits(n, 3)))]),
        rec: { ins: ['S0','S1','S2'], outs: { 3: 'H0.in' } } },
      { id: 'k61', title: 'Fig 6.1 — K-map (rows A, columns BC)', head: ['A \\ BC','00','01','11','10'],
        rows: [0, 1].map(a => [a, ...[0, 1, 3, 2].map(bc => A(vote(a, bc >> 1, bc & 1)))]) },
    ],
    mcq: [
      { q: 'Simplified output expression (Fig 6.1)?', opts: ['Q = A + BC','Q = AB + AC','Q = ABC','Q = AB + BC'], ans: 1, why: 'The 1s are at A=1 with BC = 01, 11, 10. Pair (01,11) → AC and (11,10) → AB.' },
      { q: 'Which minterms make Q = 1?', opts: ['Σm(3,5,6,7)','Σm(4,5,6,7)','Σm(5,6,7)','Σm(1,2,3)'], ans: 2, why: 'ABC = 101, 110, 111 → minterms 5, 6, 7. Minterm 4 (A only) fails: nobody else voted.' },
      { q: 'With two-input gates only, the circuit needs:', opts: ['2 AND + 1 OR','3 AND + 2 OR','1 AND + 1 OR + 1 NOT','2 OR + 1 AND'], ans: 0, why: 'Q = AB + AC → AND(A,B), AND(A,C), OR them. (A(B+C) = 1 OR + 1 AND also works.)' },
    ],
    tips: ['If H0 lights with only B and C on, your circuit has lost the supervisor veto: A must feed both AND gates.'],
  };

  const L6B = {
    id: '6E', exp: 'Experiment 6 · Exercise', title: 'Simple Majority (no veto)', pages: 'manual p. 43',
    objective: 'Re-design the circuit when the supervisor has no veto: pass if the majority (2 of 3) vote yes.',
    story: 'Now every vote counts the same. The student passes when <b>at least two</b> of A, B, C vote yes.',
    theory: ['Q = Σm(3,5,6,7). K-map gives <b>Q = AB + AC + BC</b>.', 'Two-input gates: 3 AND gates + 2 OR gates (OR the first two, then OR with the third).'],
    steps: ['Make A·B, A·C and B·C with three AND gates.', 'Combine them with two OR gates.', 'Drive LED H0 and run the test.'],
    parts: [
      { id: 'S0', type: 'switch', x: -9, z: 6, label: 'S0', sub: 'A' },
      { id: 'S1', type: 'switch', x: -6, z: 6, label: 'S1', sub: 'B' },
      { id: 'S2', type: 'switch', x: -3, z: 6, label: 'S2', sub: 'C' },
      { id: 'G1', type: 'and2', x: -2, z: -5.2, label: 'AND' },
      { id: 'G2', type: 'and2', x: -2, z: -2.2, label: 'AND' },
      { id: 'G3', type: 'and2', x: -2, z: 0.8, label: 'AND' },
      { id: 'G4', type: 'or2', x: 3.5, z: -3.7, label: 'OR' },
      { id: 'G5', type: 'or2', x: 7, z: -0.8, label: 'OR' },
      { id: 'H0', type: 'led', x: 11, z: -0.8, label: 'H0', sub: 'Q' },
    ],
    prewired: [],
    solution: [['S0.out','G1.a'],['S1.out','G1.b'],['S0.out','G2.a'],['S2.out','G2.b'],['S1.out','G3.a'],['S2.out','G3.b'],['G1.y','G4.a'],['G2.y','G4.b'],['G4.y','G5.a'],['G3.y','G5.b'],['G5.y','H0.in']],
    check: { kind: 'comb', ins: ['S0','S1','S2'], outs: ['H0.in'], outNames: ['Q'], f: (v) => [maj(v[0], v[1], v[2])] },
    tables: [
      { id: 't6e', title: 'Exercise truth table (majority)', head: ['A','B','C','Q'], rows: range(8).map(n => [...bits(n, 3), A(maj(...bits(n, 3)))]), rec: { ins: ['S0','S1','S2'], outs: { 3: 'H0.in' } } },
      { id: 'k6e', title: 'K-map (rows A, columns BC)', head: ['A \\ BC','00','01','11','10'], rows: [0, 1].map(a => [a, ...[0, 1, 3, 2].map(bc => A(maj(a, bc >> 1, bc & 1)))]) },
    ],
    mcq: [
      { q: 'Majority function of A, B, C:', opts: ['Q = A ⊕ B ⊕ C','Q = AB + AC + BC','Q = A(B + C)','Q = ABC'], ans: 1, why: 'Any pair voting yes passes the student: AB, AC or BC.' },
      { q: 'Which row changes compared with the veto version?', opts: ['ABC = 011','ABC = 100','ABC = 101','ABC = 111'], ans: 0, why: 'With no veto, B and C alone (011) are a majority, so Q becomes 1.' },
    ],
    tips: ['Two-input OR gates: OR(OR(AB, AC), BC).'],
  };

  // ---------- Experiment 7 ----------
  const segRow = (d) => SEG7[d];
  const L7 = {
    id: '7', exp: 'Experiment 7', title: 'BCD → Seven-Segment Decoder', pages: 'manual p. 44–48',
    objective: 'Drive a 7-segment display from a 4-bit BCD number through a BCD-to-7-segment decoder.',
    story: 'Connect switches S0–S3 to the decoder inputs <b>exactly like Fig 7.4</b>: S0→D3, S1→D2, S2→D1, S3→D0. Then connect decoder outputs a–g to the display segments a–g.',
    theory: ['A 7-segment display is 7 LEDs (a–g) shaped like an 8 (plus a decimal point).', 'Segment order: a = top, b = top-right, c = bottom-right, d = bottom, e = bottom-left, f = top-left, g = middle.', 'BCD inputs 1010–1111 are not valid digits (don\'t care, "x"). This decoder blanks them.', 'S0 drives D3 (the MSB), so S0 S1 S2 S3 reads the binary number left to right.'],
    steps: ['S0→D3, S1→D2, S2→D1, S3→D0.', 'Decoder a→a, b→b … g→g on the display.', 'Run the test: digits 0–9 must appear.'],
    note: 'A real 74LS47 shows 6 and 9 without the tail segment; the manual\'s Table 7.1 shows them with tails. The game follows Table 7.1.',
    parts: [
      { id: 'S0', type: 'switch', x: -11, z: 6, label: 'S0' },
      { id: 'S1', type: 'switch', x: -8.5, z: 6, label: 'S1' },
      { id: 'S2', type: 'switch', x: -6, z: 6, label: 'S2' },
      { id: 'S3', type: 'switch', x: -3.5, z: 6, label: 'S3' },
      { id: 'U1', type: 'bcd7', x: -2, z: -2, label: 'BCD/7Seg' },
      { id: 'DISP', type: 'seg7', x: 7, z: -2, label: '7-SEG' },
    ],
    prewired: [],
    solution: [['S0.out','U1.D3'],['S1.out','U1.D2'],['S2.out','U1.D1'],['S3.out','U1.D0'], ...global.LogicSim.SEGS.map(s => ['U1.' + s, 'DISP.' + s])],
    check: { kind: 'comb', ins: ['S0','S1','S2','S3'], outs: global.LogicSim.SEGS.map(s => 'DISP.' + s), outNames: global.LogicSim.SEGS, domain: range(10), f: (v) => segRow(v[0] * 8 + v[1] * 4 + v[2] * 2 + v[3]), display: 'DISP' },
    tables: [
      { id: 't72', title: 'Table 7.2 (A B C D) — and Table 7.3 (S0 S1 S2 S3) gives the same digits', head: ['A / S0','B / S1','C / S2','D / S3','Display Q'],
        rows: range(10).map(n => [...bits(n, 4), A(n, DIGITS)]), rec: { ins: ['S0','S1','S2','S3'], outs: { 4: 'seg:DISP' } } },
      { id: 'e71', title: '7.7 Exercise 1 — which letter is displayed?', head: ['a','b','c','d','e','f','g','Letter'],
        rows: [[1,1,0,0,1,1,1, A('P', LETTERS)], [1,0,0,0,1,1,1, A('F', LETTERS)]] },
      { id: 'e72', title: '7.7 Exercise 2 — outputs to display the letter', head: ['Letter','a','b','c','d','e','f','g'],
        rows: [['A', ...[1,1,1,0,1,1,1].map(x => A(x))], ['E', ...[1,0,0,1,1,1,1].map(x => A(x))]] },
    ],
    mcq: [
      { q: 'a b c d e f g = 1 1 0 0 1 1 1 shows the letter:', opts: ['A','P','F','E'], ans: 1, why: 'Segments a, b, f, g form the top loop and e is the stem → P.' },
      { q: 'a b c d e f g = 1 0 0 0 1 1 1 shows the letter:', opts: ['F','E','C','H'], ans: 0, why: 'Top (a), middle (g), and the left side (e, f) → F.' },
      { q: 'Outputs for the letter A:', opts: ['1110111','1001111','1110110','0110111'], ans: 0, why: 'Every segment except the bottom one (d).' },
      { q: 'Outputs for the letter E:', opts: ['1001110','1001111','1000111','1101111'], ans: 1, why: 'a, d, e, f, g on; b and c (the right side) off.' },
      { q: 'BCD input 1100 on this decoder gives:', opts: ['the digit 12','a don\'t care / invalid code','the letter C','the digit 2'], ans: 1, why: 'BCD only uses 0000–1001. 1010–1111 are don\'t cares (x) in Table 7.1.' },
    ],
    tips: ['If the digits look scrambled, check S0→D3 (not D0). S0 is the MSB.'],
  };

  // ---------- Experiment 8.1 ----------
  const L81A = {
    id: '8.1A', exp: 'Experiment 8.1 (Fig 8.1)', title: 'Half Adder', pages: 'manual p. 49–51',
    objective: 'Add two 1-bit numbers: Sum S and Carry C.',
    story: 'Build Fig 8.1: A on S0, B on S1. Sum S goes to LED <b>H0</b>, Carry C to LED <b>H1</b>.',
    theory: ['<b>S = A ⊕ B</b> (XOR)', '<b>C = A · B</b> (AND)', '1 + 1 = 10₂ → S = 0, C = 1.'],
    steps: ['S0 and S1 into the XOR gate → H0.', 'S0 and S1 into the AND gate → H1.', 'Run the test.'],
    parts: [
      { id: 'S0', type: 'switch', x: -9, z: 6, label: 'S0', sub: 'A' },
      { id: 'S1', type: 'switch', x: -6, z: 6, label: 'S1', sub: 'B' },
      { id: 'G1', type: 'xor2', x: 0, z: -4, label: 'XOR' },
      { id: 'G2', type: 'and2', x: 0, z: -0.5, label: 'AND' },
      { id: 'G3', type: 'or2', x: 0, z: 3, label: 'OR' },
      { id: 'H1', type: 'led', x: 8, z: -0.5, label: 'H1', sub: 'C (carry)' },
      { id: 'H0', type: 'led', x: 8, z: -4, label: 'H0', sub: 'S (sum)' },
    ],
    prewired: [],
    solution: [['S0.out','G1.a'],['S1.out','G1.b'],['S0.out','G2.a'],['S1.out','G2.b'],['G1.y','H0.in'],['G2.y','H1.in']],
    check: { kind: 'comb', ins: ['S0','S1'], outs: ['H1.in','H0.in'], outNames: ['C','S'], f: (v) => [v[0] & v[1], v[0] ^ v[1]] },
    tables: [
      { id: 't81', title: 'Table 8.1 — Half adder', head: ['A','B','C','S'], rows: range(4).map(n => { const [a, b] = bits(n, 2); return [a, b, A(a & b), A(a ^ b)]; }), rec: { ins: ['S0','S1'], outs: { 2: 'H1.in', 3: 'H0.in' } } },
    ],
    mcq: [
      { q: '8.1.7 Q1 — If A and B are the inputs of a half adder, the carry is given by:', opts: ['a) A + B','b) A · B','c) A ⊕ B','d) (A ⊕ B)′'], ans: 1, why: 'Carry is 1 only when both bits are 1 → AND.' },
      { q: 'The sum output of a half adder is:', opts: ['A · B','A + B','A ⊕ B','(A · B)′'], ans: 2, why: 'S is 1 when exactly one input is 1 → XOR.' },
    ],
    tips: ['The OR gate is a distractor: OR gives 1 for 1+1, but the sum bit must be 0.'],
  };

  const L81B = {
    id: '8.1B', exp: 'Experiment 8.1 (Fig 8.2)', title: 'Full Adder', pages: 'manual p. 49–51',
    objective: 'Add three 1-bit numbers (A, B and carry-in C).',
    story: 'Build Fig 8.2 from two half adders and an OR gate. A=S0, B=S1, C=S2. Sum S → <b>H0</b>, carry C1 → <b>H1</b>.',
    theory: ['<b>S = A ⊕ B ⊕ C</b>', '<b>C1 = (A ⊕ B)·C + A·B</b>', 'Half adder 1 adds A+B, half adder 2 adds that sum + C, and OR joins the two carries.'],
    steps: ['XOR1(A,B) and AND1(A,B).', 'XOR2(XOR1, C) → H0.  AND2(XOR1, C).', 'OR(AND1, AND2) → H1.'],
    parts: [
      { id: 'S0', type: 'switch', x: -10, z: 6, label: 'S0', sub: 'A' },
      { id: 'S1', type: 'switch', x: -7.5, z: 6, label: 'S1', sub: 'B' },
      { id: 'S2', type: 'switch', x: -5, z: 6, label: 'S2', sub: 'C' },
      { id: 'X1', type: 'xor2', x: -4, z: -5, label: 'XOR' },
      { id: 'A1', type: 'and2', x: -4, z: -1.5, label: 'AND' },
      { id: 'X2', type: 'xor2', x: 2, z: -5, label: 'XOR' },
      { id: 'A2', type: 'and2', x: 2, z: -1.5, label: 'AND' },
      { id: 'O1', type: 'or2', x: 6.5, z: 1.5, label: 'OR' },
      { id: 'H0', type: 'led', x: 11, z: -5, label: 'H0', sub: 'S' },
      { id: 'H1', type: 'led', x: 11, z: 1.5, label: 'H1', sub: 'C1' },
    ],
    prewired: [],
    solution: [['S0.out','X1.a'],['S1.out','X1.b'],['S0.out','A1.a'],['S1.out','A1.b'],['X1.y','X2.a'],['S2.out','X2.b'],['X1.y','A2.a'],['S2.out','A2.b'],['A2.y','O1.a'],['A1.y','O1.b'],['X2.y','H0.in'],['O1.y','H1.in']],
    check: { kind: 'comb', ins: ['S0','S1','S2'], outs: ['H1.in','H0.in'], outNames: ['C1','S'], f: (v) => { const s = v[0] + v[1] + v[2]; return [s >> 1, s & 1]; } },
    tables: [
      { id: 't82', title: 'Table 8.2 — Full adder', head: ['A','B','C','C1','S'], rows: range(8).map(n => { const b = bits(n, 3); const s = b[0] + b[1] + b[2]; return [...b, A(s >> 1), A(s & 1)]; }), rec: { ins: ['S0','S1','S2'], outs: { 3: 'H1.in', 4: 'H0.in' } } },
    ],
    mcq: [
      { q: '8.1.7 Q2 — How many bits are added by a full adder circuit?', opts: ['a) 2','b) 3','c) 4','d) 5'], ans: 1, why: 'A, B and the carry-in.' },
      { q: 'A=1, B=1, C=1 gives:', opts: ['C1=1, S=0','C1=0, S=1','C1=1, S=1','C1=0, S=0'], ans: 2, why: '1+1+1 = 3 = 11₂.' },
    ],
    tips: ['XOR1\'s output feeds TWO gates (XOR2 and AND2). One output pin can drive many wires.'],
  };

  // ---------- Experiment 8.2 ----------
  const fax = [7.5, 2.5, -2.5, -7.5]; // FA0..FA3 x positions (bit 0 on the right)
  const parts82 = [];
  for (let i = 0; i < 4; i++) {
    parts82.push({ id: 'FA' + i, type: 'fa', x: fax[i], z: -0.5, label: 'FA' + i });
    parts82.push({ id: 'A' + i, type: 'switch', x: fax[i] - 0.9, z: 6.2, label: 'A' + i, small: true });
    parts82.push({ id: 'B' + i, type: 'switch', x: fax[i] + 0.9, z: 6.2, label: 'B' + i, small: true });
    parts82.push({ id: 'LS' + i, type: 'led', x: fax[i] + 0.6, z: -6, label: 'S' + i });
  }
  parts82.push({ id: 'LS4', type: 'led', x: -11.5, z: -6, label: 'S4' });
  parts82.push({ id: 'GND', type: 'railL', x: 11.8, z: -0.5, label: 'L', sub: '0' });
  const rows82 = [['0000','0000'],['0001','0011'],['0100','0101'],['0111','0110'],['1000','1000'],['1010','1011'],['1101','1100'],['1111','1111']];
  const L82 = {
    id: '8.2', exp: 'Experiment 8.2', title: '4-bit Ripple-Carry Adder', pages: 'manual p. 52–54',
    objective: 'Join four full adders to add two 4-bit numbers.',
    story: 'The A and B switches are already wired to the four full adders. <b>You build the carry chain</b>: each Cout feeds the next stage\'s Cin, FA0\'s Cin goes to L (0), and the sums go to LEDs S0–S4.',
    theory: ['Each full adder adds one bit column: Ai + Bi + Ci.', 'Carry ripples left: Cout(FAi) → Cin(FAi+1).', 'S4 is the final carry out of FA3, so 4 bits + 4 bits can give a 5-bit sum (max 15+15 = 30).', 'An n-bit adder needs n full adders.'],
    steps: ['Cin of FA0 → L (logic 0).', 'Cout FA0→Cin FA1, Cout FA1→Cin FA2, Cout FA2→Cin FA3.', 'S of each FA → LED S0…S3, and Cout FA3 → LED S4.'],
    parts: parts82,
    prewired: range(4).flatMap(i => [['A' + i + '.out', 'FA' + i + '.A'], ['B' + i + '.out', 'FA' + i + '.B']]),
    solution: [['GND.out','FA0.Cin'],['FA0.Cout','FA1.Cin'],['FA1.Cout','FA2.Cin'],['FA2.Cout','FA3.Cin'],['FA0.S','LS0.in'],['FA1.S','LS1.in'],['FA2.S','LS2.in'],['FA3.S','LS3.in'],['FA3.Cout','LS4.in']],
    check: { kind: 'comb', ins: ['A3','A2','A1','A0','B3','B2','B1','B0'], outs: ['LS4.in','LS3.in','LS2.in','LS1.in','LS0.in'], outNames: ['S4','S3','S2','S1','S0'],
      show: rows82.map(([a, b]) => parseInt(a + b, 2)),
      f: (v) => { const a = v[0] * 8 + v[1] * 4 + v[2] * 2 + v[3], b = v[4] * 8 + v[5] * 4 + v[6] * 2 + v[7]; return bits(a + b, 5); } },
    tables: [
      { id: 't821', title: 'Table 8.1 (Exp 8.2) — 4-bit adder', head: ['A3','A2','A1','A0','B3','B2','B1','B0','S4','S3','S2','S1','S0'],
        rows: rows82.map(([a, b]) => { const s = bits(parseInt(a, 2) + parseInt(b, 2), 5); return [...a.split('').map(Number), ...b.split('').map(Number), ...s.map(x => A(x))]; }),
        rec: { ins: ['A3','A2','A1','A0','B3','B2','B1','B0'], outs: { 8: 'LS4.in', 9: 'LS3.in', 10: 'LS2.in', 11: 'LS1.in', 12: 'LS0.in' } } },
    ],
    mcq: [
      { q: '8.2.7 — Full adders needed to add two 8-bit numbers:', opts: ['a) 2','b) 8','c) 16','d) 32'], ans: 1, why: 'One full adder per bit column.' },
      { q: '1010 + 1011 = ?', opts: ['10101 (21)','01101 (13)','10011 (19)','11001 (25)'], ans: 0, why: '10 + 11 = 21 = 10101₂.' },
    ],
    tips: ['If the answer is right only for small numbers, a carry link is missing.', 'Left floating, FA0\'s Cin reads 0 here, but on a real board a floating TTL input often reads 1. Always tie it to L.'],
    requireWired: ['FA0.Cin'],
  };

  // ---------- Experiment 9.1 ----------
  const zs = [-7, -5, -3, -1, 1, 3, 5, 7];
  const parts91 = [
    { id: 'SA2', type: 'switch', x: -11.5, z: -4.5, label: 'A2', pin: 'right', small: true },
    { id: 'SA1', type: 'switch', x: -11.5, z: 0, label: 'A1', pin: 'right', small: true },
    { id: 'SA0', type: 'switch', x: -11.5, z: 4.5, label: 'A0', pin: 'right', small: true },
    { id: 'N2', type: 'not1', x: -6.5, z: -3.5, label: 'NOT' },
    { id: 'N1', type: 'not1', x: -6.5, z: 0.5, label: 'NOT' },
    { id: 'N0', type: 'not1', x: -6.5, z: 4.5, label: 'NOT' },
  ];
  zs.forEach((z, k) => { parts91.push({ id: 'G' + k, type: 'and3', x: 3, z, label: 'D' + k }); parts91.push({ id: 'D' + k, type: 'led', x: 9.5, z, label: 'D' + k }); });
  const lit = (k, bit) => (k >> bit) & 1; // A2 = bit 2
  const src91 = (bit, val) => val ? (['SA0','SA1','SA2'][bit] + '.out') : (['N0','N1','N2'][bit] + '.y');
  const andWires = (k) => [['a', 2], ['b', 1], ['c', 0]].map(([pin, bit]) => [src91(bit, lit(k, bit)), 'G' + k + '.' + pin]);
  // Like the bus lines with junction dots in Fig 9.1: each signal runs to its first AND input,
  // then hops from that input to the next one that needs it (a daisy chain of stacked plugs).
  const chain91 = (ks) => {
    const last = {}, out = [];
    for (const k of ks) for (const [src, dst] of andWires(k)) { out.push([last[src] || src, dst]); last[src] = dst; }
    return out;
  };
  const lastPin91 = (src) => { let p = null; for (const k of range(6)) for (const [s2, d] of andWires(k)) if (s2 === src) p = d; return p; };
  const solve91 = (ks) => { const seen = {}; return ks.flatMap(k => andWires(k).map(([src, dst]) => { const from = seen[src] || lastPin91(src) || src; seen[src] = dst; return [from, dst]; })); };
  const L91 = {
    id: '9.1', exp: 'Experiment 9.1', title: '3-to-8 Line Decoder', pages: 'manual p. 55–57',
    objective: 'Turn a 3-bit binary input into one active line out of 8.',
    story: 'Most of Fig 9.1 is pre-wired. <b>You finish it</b>: feed the three NOT gates from A2, A1, A0, then wire the inputs of the <b>D6</b> and <b>D7</b> AND gates.',
    theory: ['N inputs → 2ᴺ outputs. Exactly one output is 1 for each input code.', 'Dk = AND of the three literals that match k in binary, e.g. D6 = A2·A1·A0′ (110).', 'D7 = A2·A1·A0 (111).'],
    steps: ['A2→NOT(top), A1→NOT(middle), A0→NOT(bottom).', 'D6 gate: A2, A1, A0′ (NOT output of A0).', 'D7 gate: A2, A1, A0.'],
    parts: parts91,
    prewired: [...chain91(range(6)), ...range(8).map(k => ['G' + k + '.y', 'D' + k + '.in'])],
    solution: [['SA2.out','N2.a'],['SA1.out','N1.a'],['SA0.out','N0.a'], ...solve91([6, 7])],
    check: { kind: 'comb', ins: ['SA2','SA1','SA0'], outs: [7,6,5,4,3,2,1,0].map(k => 'D' + k + '.in'), outNames: ['D7','D6','D5','D4','D3','D2','D1','D0'], f: (v) => { const n = v[0] * 4 + v[1] * 2 + v[2]; return [7,6,5,4,3,2,1,0].map(k => k === n ? 1 : 0); } },
    tables: [
      { id: 't91', title: 'Table 9.1 — 3-to-8 decoder', head: ['A2','A1','A0','D7','D6','D5','D4','D3','D2','D1','D0'],
        rows: range(8).map(n => [...bits(n, 3), ...[7,6,5,4,3,2,1,0].map(k => A(k === n ? 1 : 0))]),
        rec: { ins: ['SA2','SA1','SA0'], outs: Object.fromEntries([7,6,5,4,3,2,1,0].map((k, i) => [3 + i, 'D' + k + '.in'])) } },
    ],
    mcq: [
      { q: '9.1.7 Q1 — A decoder has 4 inputs. How many outputs does it have?', opts: ['a) 1','b) 4','c) 8','d) 16'], ans: 3, why: '2⁴ = 16.' },
      { q: '9.1.7 Q2 — A decoder has 32 outputs. How many inputs does it have?', opts: ['b) 2','c) 5','d) 16','e) 32'], ans: 1, why: '2⁵ = 32, so 5 inputs. (The manual labels the options b–e.)' },
      { q: 'Which AND gate input set gives D6?', opts: ['A2 A1 A0','A2 A1 A0′','A2′ A1 A0','A2 A1′ A0′'], ans: 1, why: '6 = 110 → A2=1, A1=1, A0=0 → use A0′.' },
    ],
    tips: ['If two LEDs light at once, one AND gate has a true literal where it needs the complement.'],
  };

  // ---------- Experiment 9.2 ----------
  const parts92 = [];
  const Ivals = [0, 1, 0, 1, 0, 1, 0, 1]; // Fig 9.2
  zs.forEach((z, k) => {
    parts92.push({ id: 'I' + k, type: 'switch', x: -12, z, label: 'I' + k, pin: 'right', small: true, value: Ivals[k] });
    parts92.push({ id: 'G' + k, type: 'and2', x: 1, z, label: '&' + k, compact: true });
  });
  parts92.push({ id: 'SS2', type: 'switch', x: -8.3, z: -2.4, label: 'S2', pin: 'right', small: true });
  parts92.push({ id: 'SS1', type: 'switch', x: -8.3, z: 0, label: 'S1', pin: 'right', small: true });
  parts92.push({ id: 'SS0', type: 'switch', x: -8.3, z: 2.4, label: 'S0', pin: 'right', small: true });
  parts92.push({ id: 'DEC', type: 'dec38', x: -3.6, z: 0, label: '3-8 DEC' });
  parts92.push({ id: 'OR8', type: 'or8', x: 6, z: 0, label: 'OR' });
  parts92.push({ id: 'Q', type: 'led', x: 10.5, z: 0, label: 'Q' });
  const L92 = {
    id: '9.2', exp: 'Experiment 9.2', title: '8-to-1 Multiplexer', pages: 'manual p. 58–60',
    objective: 'Select one of 8 data inputs with 3 select lines.',
    story: 'Fig 9.2: a 3-to-8 decoder enables one AND gate at a time. Data I0–I7 (set to 0 1 0 1 0 1 0 1 as in the figure), the AND→OR links and the LED are pre-wired. <b>You wire</b> S2, S1, S0 into the decoder and each decoder output Dk into AND gate k.',
    theory: ['2ᴺ data inputs need N select lines: 8 inputs → 3 select lines.', 'Q = I(n) where n = S2 S1 S0 in binary.', 'Each AND gate passes its data input only when the decoder enables it, and the OR collects the result.'],
    steps: ['S2→A2, S1→A1, S0→A0 on the decoder.', 'Decoder Dk → second input of AND gate k (k = 0…7).', 'Run the test: it also tries other I0–I7 patterns.'],
    parts: parts92,
    prewired: [...range(8).map(k => ['I' + k + '.out', 'G' + k + '.a']), ...range(8).map(k => ['G' + k + '.y', 'OR8.i' + k]), ['OR8.y', 'Q.in']],
    solution: [['SS2.out','DEC.A2'],['SS1.out','DEC.A1'],['SS0.out','DEC.A0'], ...range(8).map(k => ['DEC.D' + k, 'G' + k + '.b'])],
    check: { kind: 'comb', ins: ['SS2','SS1','SS0','I0','I1','I2','I3','I4','I5','I6','I7'], outs: ['Q.in'], outNames: ['Q'],
      show: range(8).map(s => (s << 8) | parseInt(Ivals.join(''), 2)),
      f: (v) => [v[3 + (v[0] * 4 + v[1] * 2 + v[2])]] },
    tables: [
      { id: 't92', title: 'Table 9.2 — 8-to-1 MUX (I0..I7 = 0 1 0 1 0 1 0 1)', head: ['S2','S1','S0','Q','Q follows'],
        rows: range(8).map(n => [...bits(n, 3), A(Ivals[n]), A('I' + n, range(8).map(k => 'I' + k))]),
        rec: { ins: ['SS2','SS1','SS0'], outs: { 3: 'Q.in' }, preset: Object.fromEntries(Ivals.map((v, k) => ['I' + k, v])) } },
    ],
    mcq: [
      { q: '9.2.7 — The number of select lines in an 8-to-1 multiplexer is:', opts: ['a) 1','b) 2','c) 3','d) 8'], ans: 2, why: '2³ = 8.' },
      { q: 'With Fig 9.2\'s data (0 1 0 1 0 1 0 1), Q is always equal to:', opts: ['S2','S1','S0','0'], ans: 2, why: 'Odd inputs are 1, and odd select codes have S0 = 1.' },
    ],
    tips: ['Flip I3 while S2S1S0 = 011: Q follows it. Flip any other I: nothing happens.'],
  };

  // ---------- Experiment 10 ----------
  const t101 = [[0,0,0],[0,0,1],[0,1,0],[1,0,0],[1,1,0],[1,0,1],[0,1,1],[1,1,1]]; // Qn-1 J K (manual order)
  const jk = (q, j, k) => (j && !k) ? 1 : (!j && k) ? 0 : (j && k) ? (q ? 0 : 1) : q;
  const seq10 = [];
  t101.forEach(([q, j, k], i) => {
    const qn = jk(q, j, k);
    seq10.push({ set: { S0: j, S1: k }, label: 'Row ' + (i + 1) + ': Qn-1=' + q + ', J=' + j + ', K=' + k });
    const tag = 'Row ' + (i + 1) + ' (J' + j + ' K' + k + ') ';
    seq10.push({ set: { S2: 1 }, expect: { 'H0.in': q, 'H1.in': 1 - q }, label: tag + 'C↑: Q stays ' + q });
    seq10.push({ set: { S2: 0 }, expect: { 'H0.in': qn, 'H1.in': 1 - qn }, label: tag + 'C↓: Q → ' + qn, row: i });
  });
  const L10 = {
    id: '10', exp: 'Experiment 10', title: 'JK Flip-Flop', pages: 'manual p. 61–63',
    objective: 'Study the operation of a negative-edge-triggered JK flip-flop.',
    story: 'Fig 10.1: J = S0, K = S1, clock C = S2. Q → LED <b>H0</b>, Q′ → LED <b>H1</b>. Flip S2 up then down: the flip-flop acts on the <b>falling edge</b> (the bubble on C1).',
    theory: ['J K = 00 → no change, 01 → reset (0), 10 → set (1), 11 → toggle.', 'Sequential: Q depends on inputs AND the previous state Qn-1.', 'This board\'s flip-flop is negative-edge triggered: nothing happens when C rises. Q updates when C falls.'],
    steps: ['S0→J, S1→K, S2→C.', 'Q→H0, Q′→H1.', 'Run the test: it plays the 8 rows of Table 10.1 in order.'],
    parts: [
      { id: 'S0', type: 'switch', x: -9, z: 6, label: 'S0', sub: 'J' },
      { id: 'S1', type: 'switch', x: -6, z: 6, label: 'S1', sub: 'K' },
      { id: 'S2', type: 'switch', x: -3, z: 6, label: 'S2', sub: 'C (clock)' },
      { id: 'FF', type: 'jkff', x: 0, z: -2, label: 'JK FF' },
      { id: 'H0', type: 'led', x: 8, z: -3.6, label: 'H0', sub: 'Q' },
      { id: 'H1', type: 'led', x: 8, z: -0.4, label: 'H1', sub: 'Q′' },
    ],
    prewired: [],
    solution: [['S0.out','FF.J'],['S1.out','FF.K'],['S2.out','FF.C'],['FF.Q','H0.in'],['FF.Qn','H1.in']],
    check: { kind: 'seq', steps: seq10 },
    tables: [
      { id: 't101', title: 'Table 10.1 (C = ↓ falling edge)', head: ['Qn-1','J','K','C','Q'], rows: t101.map(([q, j, k]) => [q, j, k, '↓', A(jk(q, j, k))]) },
      { id: 't102', title: 'Table 10.2 (rearranged)', head: ['J','K','C','Qn-1','Q'], rows: range(8).map(n => { const [j, k, q] = bits(n, 3); return [j, k, '↓', q, A(jk(q, j, k))]; }) },
      { id: 't103', title: 'Table 10.3 (characteristic table)', head: ['J','K','C','Q'], rows: [[0,0,'↓',A('Qn-1',['0','1','Qn-1','Q′n-1'])],[0,1,'↓',A('0',['0','1','Qn-1','Q′n-1'])],[1,0,'↓',A('1',['0','1','Qn-1','Q′n-1'])],[1,1,'↓',A('Q′n-1',['0','1','Qn-1','Q′n-1'])]] },
    ],
    mcq: [
      { q: '10.7 — A negative-edge JK flip-flop has Q = 1. With J = 1 and K = 1, what is Q after three negative edges?', opts: ['a) 0','b) 1'], ans: 0, why: 'J=K=1 toggles on each edge: 1 → 0 → 1 → 0.' },
      { q: 'J = 0, K = 1 at the falling edge:', opts: ['Set (Q=1)','Reset (Q=0)','Toggle','No change'], ans: 1, why: 'K is the reset input.' },
      { q: 'When does this flip-flop change state?', opts: ['While C = 1','On the rising edge of C','On the falling edge of C','Whenever J or K changes'], ans: 2, why: 'The bubble on C1 means negative-edge triggered.' },
    ],
    tips: ['To make Qn-1 = 1 before a row, pulse once with J=1, K=0. For Qn-1 = 0, pulse with J=0, K=1.'],
  };

  // ---------- Experiment 11 ----------
  const counterParts = () => [
    { id: 'S0', type: 'button', x: -10.5, z: 5.5, label: 'S0', sub: 'clock (press)' },
    { id: 'VH', type: 'railH', x: -11.8, z: -6.8, label: 'H', sub: '1' },
    { id: 'VL', type: 'railL', x: -11.8, z: -4.8, label: 'L', sub: '0' },
    { id: 'F1', type: 'jkff', x: -6.5, z: -3.5, label: 'FF1' },
    { id: 'F2', type: 'jkff', x: -1, z: -3.5, label: 'FF2' },
    { id: 'F3', type: 'jkff', x: 4.5, z: -3.5, label: 'FF3' },
    { id: 'U1', type: 'bcd7', x: 2.5, z: 4, label: 'BCD/7Seg' },
    { id: 'DISP', type: 'seg7', x: 9.5, z: 3, label: '7-SEG' },
  ];
  const segWires = global.LogicSim.SEGS.map(s => ['U1.' + s, 'DISP.' + s]);
  // Fig 11.1/11.2: the H line runs along the top with a junction dot at each flip-flop, dropping to J and K
  const jkH = [['VH.out','F1.J'],['F1.J','F1.K'],['F1.J','F2.J'],['F2.J','F2.K'],['F2.J','F3.J'],['F3.J','F3.K']];
  const outsToDec = [['F1.Q','U1.D0'],['F2.Q','U1.D1'],['F3.Q','U1.D2'],['VL.out','U1.D3']];
  const cnt = (dir) => { const r = []; let s = 0; for (let i = 0; i < 10; i++) { s = (s + dir + 8) % 8; r.push(s); } return r; };
  const seqCnt = (dir) => cnt(dir).map((s, i) => ({ pulse: 'S0', expect: { 'U1.D3': 0, 'U1.D2': (s >> 2) & 1, 'U1.D1': (s >> 1) & 1, 'U1.D0': s & 1 }, label: 'Clock ↓' + (i + 1) + ' → ' + bits(s, 3).join('') + ' (' + s + ')', row: i }));
  const cntTable = (id, title, dir) => ({ id, title, head: ['CK','Q3','Q2','Q1','Display'], rows: cnt(dir).map((s, i) => ['↓' + (i + 1), ...bits(s, 3).map(x => A(x)), A(s, DIGITS.slice(0, 8))]) });
  const L11U = {
    id: '11U', exp: 'Experiment 11 (Fig 11.1)', title: 'MOD-8 Asynchronous UP Counter', pages: 'manual p. 64–66',
    objective: 'Build a ripple counter from 3 JK flip-flops that counts 0→7.',
    story: 'Fig 11.1: tie every J and K to <b>H</b> (toggle mode). S0 clocks FF1, <b>1Q clocks FF2</b>, <b>2Q clocks FF3</b>. Show the count on the display: 1Q→D0, 2Q→D1, 3Q→D2, L→D3.',
    theory: ['J = K = 1 → each flip-flop toggles on every falling edge of its clock.', 'Each stage divides the frequency by 2, so 3 stages give 2³ = 8 states (MOD-8).', '<b>Falling-edge flip-flops clocked from Q count UP</b>; clocked from Q′ they count DOWN.', 'Asynchronous (ripple): each flip-flop has a different clock, so outputs change with a small delay.'],
    steps: ['H → J and K of all three flip-flops.', 'S0 → C1, 1Q → C2, 2Q → C3.', '1Q→D0, 2Q→D1, 3Q→D2, L→D3, then press S0 (or Run Test).'],
    parts: counterParts(),
    prewired: segWires,
    solution: [...jkH, ['S0.out','F1.C'], ['F1.Q','F2.C'], ['F2.Q','F3.C'], ...outsToDec],
    check: { kind: 'seq', steps: seqCnt(1), resetFirst: true },
    tables: [cntTable('t111', 'Table 11.1 — UP counter (start at 000, state after each falling edge)', 1)],
    mcq: [
      { q: '11.7 Q1 — A MOD-8 forward counter is at 110. What is its state after 3 clock pulses?', opts: ['a) 001','b) 010','c) 011','d) 111'], ans: 0, why: '6 + 3 = 9, and 9 mod 8 = 1 → 001.' },
      { q: 'How many flip-flops does a MOD-8 counter need?', opts: ['2','3','4','8'], ans: 1, why: '2³ = 8 states.' },
      { q: 'In Fig 11.1, what makes it count UP?', opts: ['J and K tied to L','FF2 clocked from 1Q','FF2 clocked from 1Q′','Using a 7-segment display'], ans: 1, why: 'With falling-edge flip-flops, clocking from Q gives an up count.' },
    ],
    tips: ['If the display stays at 0 or only flips 0/1, check that J and K of every stage go to H.', 'H feeds six pins, like the H line in the figure: H → 1J, then hop 1J → 1K and 1J → 2J, and so on. A socket holds at most 4 stacked plugs.'],
  };
  const L11D = {
    id: '11D', exp: 'Experiment 11 (Fig 11.2)', title: 'MOD-8 Asynchronous DOWN Counter', pages: 'manual p. 64–66',
    objective: 'Change one thing to make the counter count 7→0.',
    story: 'Fig 11.2 is Fig 11.1 with one change: <b>FF2 is clocked from 1Q′</b> and <b>FF3 from 2Q′</b>. The display still reads 1Q, 2Q, 3Q.',
    theory: ['Clocking a falling-edge stage from Q′ makes it toggle when the previous Q RISES, so the count goes down.', 'Starting from 000, the first pulse gives 111 (7).'],
    steps: ['H → all J and K.  S0 → C1.', '1Q′ → C2, 2Q′ → C3.', '1Q→D0, 2Q→D1, 3Q→D2, L→D3.'],
    parts: counterParts(),
    prewired: segWires,
    solution: [...jkH, ['S0.out','F1.C'], ['F1.Qn','F2.C'], ['F2.Qn','F3.C'], ...outsToDec],
    check: { kind: 'seq', steps: seqCnt(-1), resetFirst: true },
    tables: [cntTable('t112', 'Table 11.2 — DOWN counter (start at 000, state after each falling edge)', -1)],
    mcq: [
      { q: '11.7 Q2 — A MOD-8 reverse counter is at 011. What is its state after 4 clock pulses?', opts: ['a) 001','b) 010','c) 011','d) 111'], ans: 3, why: '3 − 4 = −1 → 7 (mod 8) → 111.' },
      { q: 'A down counter at 000 receives one pulse. New state?', opts: ['001','111','000','100'], ans: 1, why: 'It wraps around: 0 − 1 = 7.' },
    ],
    tips: ['If it counts up, you clocked from Q instead of Q′.'],
  };

  global.LEVELS = [L6A, L6B, L7, L81A, L81B, L82, L91, L92, L10, L11U, L11D];
  global.LevelUtil = { bits };
})(typeof window !== 'undefined' ? window : globalThis);
