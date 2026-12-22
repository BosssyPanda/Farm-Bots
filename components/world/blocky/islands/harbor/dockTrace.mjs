// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/dockTrace.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Harbor run's script, with no three.js in it: the card's own logic (screen.js) run on a real Stack and a real Queue, the list
// of everything that happened, and the clock that says when each thing happens. The demo plays exactly this trace; nothing here
// knows about meshes, so tools/harbor-demo-check.mjs can compare it with an independent re-run.
//
//   1  // Stack the crates, then ship them.
//   2  for (int i = 0; i < 6; i++) {
//   3      well.push(pallet[i]);
//   4  }
//   5  while (!well.isEmpty()) {
//   6      Crate top = well.pop();
//   7      Boat boat = dock.dequeue();
//   8      boat.load(top);
//   9  }
//
// The dock's line starts with boats 1..4 in the channel (1 = the south end, the front). The card never enqueues, so the three boats
// waiting in the basin (5, 6, 7) join the back of the line, one each time the dock hands a boat out: that top-up is the stage's
// staging, it is recorded on the dequeue event as `joined`, and it never changes which boat is dequeued.

export const PALLET = [3, 1, 4, 6, 2, 5]; // crate values on the Inbound Pallet, slot 0..5 (moveParts.js CRATE_VALUES)
export const LINE0 = [1, 2, 3, 4];
export const BASIN = [5, 6, 7];

export class Stack {
  constructor() {
    this.items = [];
    this.peak = 0;
  }
  push(v) {
    this.items.push(v);
    this.peak = Math.max(this.peak, this.items.length);
  }
  pop() {
    if (this.items.length === 0) throw new Error('pop on an empty stack');
    return this.items.pop();
  }
  isEmpty() {
    return this.items.length === 0;
  }
  get size() {
    return this.items.length;
  }
}

export class Queue {
  constructor(boats, waiting) {
    this.line = boats.slice();
    this.waiting = waiting.slice();
  }
  // Hands out the boat at the FRONT. Returns { boat, joined }: joined = the basin boat that joined the back, or null.
  dequeue() {
    if (this.line.length === 0) throw new Error('dequeue on an empty line');
    const boat = this.line.shift();
    const joined = this.waiting.length ? this.waiting.shift() : null;
    if (joined !== null) this.line.push(joined);
    return { boat, joined };
  }
  isEmpty() {
    return this.line.length === 0;
  }
}

// Runs the card. Every event carries the card line it is on (1-based), the size of the stack and the line after it.
export function runCard(pallet = PALLET, line0 = LINE0, basin = BASIN) {
  const events = [];
  const well = new Stack();
  const dock = new Queue(line0, basin);
  const emit = (e) => events.push({ n: events.length, ...e });

  for (let i = 0; i < pallet.length; i++) {
    emit({ kind: 'for', line: 2, i, go: true });
    well.push(pallet[i]);
    emit({ kind: 'push', line: 3, i, value: pallet[i], size: well.size });
  }
  emit({ kind: 'for', line: 2, i: pallet.length, go: false });

  let k = 0;
  while (true) {
    const empty = well.isEmpty();
    emit({ kind: 'while', line: 5, empty });
    if (empty) break;
    const top = well.pop();
    emit({ kind: 'pop', line: 6, value: top, size: well.size, k });
    const { boat, joined } = dock.dequeue();
    emit({ kind: 'dequeue', line: 7, boat, joined, line_after: dock.line.slice(), k });
    emit({ kind: 'load', line: 8, boat, value: top, k });
    k += 1;
  }
  return { events, peak: well.peak, pushes: pallet.length, loads: k, boatsSailed: k, finalLine: dock.line.slice(), pallet: pallet.slice() };
}

// ---- the clock ----------------------------------------------------------------------------------------------------------------
// One beat per action (a push, a pop, a dequeue, a load). A `for` or `while` test is a short blink of its own line, inside the
// beat before the action it guards.
export const BEAT = 0.6;
export const DUR = {
  for: 0.16, // the loop test lights line 2 before the push
  forExit: 0.34,
  while: 0.3,
  push: BEAT, // crate arcs pallet -> well (the for blink sits inside this beat)
  pop: BEAT,
  dequeue: BEAT, // the front boat comes out of the line, the rest shuffle forward
  load: 0.85, // the crate arcs from the well to the boat's deck
};
// Within an event: when the motion starts and how long it lasts (seconds after the event's t0).
export const MOTION = {
  push: { start: 0.14, dur: 0.46 }, // the crate flight (the 0.14 s before is the for blink)
  pop: { start: 0, dur: 0.5 },
  dequeue: { start: 0, dur: 1.05 }, // the boat shuffle
  load: { start: 0, dur: 0.78 },
};

export function planTimes(trace, offset = 0) {
  let t = offset;
  const timed = [];
  for (const e of trace.events) {
    let dur;
    if (e.kind === 'for') dur = e.go ? 0 : DUR.forExit; // the for blink of a push is folded into the push beat
    else if (e.kind === 'while') dur = DUR.while;
    else dur = DUR[e.kind];
    timed.push({ ...e, t0: t, dur });
    t += dur;
  }
  return { events: timed, length: t - offset, end: t };
}
