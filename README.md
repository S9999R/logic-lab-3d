# Logic Lab 3D · DLD Lab Exam Trainer

**▶ Play it here: https://s9999r.github.io/logic-lab-3d/**

A 3D digital trainer board in your browser. Build the circuits from DLD lab
Experiments 1 to 11, flip the switches, and watch the signals move through the wires.

![Wiring a circuit, flipping switches and running the test](media/demo.gif)

## How to play

1. **Pick a level** from the ☰ menu. Each level is one experiment from the lab manual.
2. **Plug in wires.** Click a socket, then click another socket. Pick a wire colour in the toolbar.
   - Gold sockets are **outputs**, silver sockets are **inputs**.
3. **Flip the switches.** Click a switch. A wire glows and sparks when it carries a **1**.
4. **Press ▶ Run Test.** The game tries every row of the truth table and marks each ✓ or ✗.
   If something is wrong, it tells you what (for example "carry in is floating").
5. **Fill in the Tables and answer the Quiz** in the side panel, just like the manual.

## Wiring like the real board

- **One signal to many inputs:** stack plugs. Click a wire's black plug to start a new wire
  from that socket. This is what the junction dots in the manual's figures mean.
- **At most 4 plugs** fit on one socket. When a socket is full, continue from another
  socket that already carries the signal.
- **Two outputs into one input is blocked.** On a real board that is a short circuit.
  To combine two signals, use a gate (AND / OR).
- **Delete a wire:** click it (it turns white), then press Delete or Backspace,
  or right-click the wire. Grey wires are part of the kit and stay.

| Key | Action |
|---|---|
| Delete / Backspace | Remove the selected wire |
| Ctrl + Z | Undo the last wire |
| Esc | Cancel the wire you are drawing |
| T | Top view |
| R | Reset the camera |
| Mouse drag / wheel | Rotate / zoom the board |

## Levels

| Level | Experiment |
|---|---|
| 1.1 · 1.2 · 1.3 | AND gate · OR gate · NOT gate |
| 1.4 · 1.5 | NAND gate · XOR gate |
| 2.1 · 2.2 · 2.3 · 2.4 | Logic circuits from basic gates |
| 3.1A · 3.1B | Associative law |
| 3.2A · 3.2B | Distributive law |
| 3.3A · 3.3B | DeMorgan's theorems |
| 4.1 · 4.2 · 4.3 | NOT, AND and OR from NAND gates |
| 4.4 · 4.7 | A·B′ + C′ with basic gates · with NAND only |
| 5.1A · 5.1B | Simplify with Boolean algebra |
| 5.2A · 5.2B | Simplify with a K-map |
| 6 · 6E | Combinational logic from a word problem (committee vote, majority) |
| 7 | BCD to 7-segment display |
| 8.1A · 8.1B | Half adder · full adder |
| 8.2 | 4-bit adder |
| 9.1 | 3-to-8 line decoder |
| 9.2 | 8-to-1 multiplexer |
| 10 | JK flip-flop |
| 11U · 11D | MOD-8 up counter · down counter |

Stuck? **💡 Solution** wires the reference circuit, and **📖 Answer Sheet** has every
solved table and multiple-choice answer.

No install or build step: everything runs in the browser, and your progress is saved in it.
3D graphics: [three.js](https://threejs.org) (MIT licence, see `vendor/THREE_LICENSE.txt`).
