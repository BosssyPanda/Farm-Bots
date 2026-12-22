// Step 1 "What is a value?" (id: value). THE WORKED EXAMPLE: copy this file for a new step and change the parts.
//
// How a step is written (the stage calls createStep(ctx) once per visit, then enter(), then update() every frame):
//   ctx.step    this step's entry of words.json (ctx.step.try.options, .right, ...: never retype words, read them)
//   ctx.kit     the parts and motions (kit.nest(), kit.drop(), ...). Everything it makes is freed with the step.
//   ctx.group   the step's THREE.Group: origin = middle of the bench top, x right, y up, z toward the player.
//   ctx.bossy   look(target) / point(target) / cheer() / idle(), targets in group coordinates.
//   ctx.reduced true: kit motions already jump to their end; wait() and drop() return at once. Never branch on it for motion.
//   ctx.carry   what earlier steps handed on (read-only here); return your own from carry().
// The step returns { enter, update, spots, act, code, busy, dispose }:
//   enter()   builds nothing new: starts the intro. May return a promise (the stage does not wait for it).
//   spots()   [{ id, label, box }]: what the player may click, as boxes in group coordinates (kit.hit does it for objects).
//             Return [] while the intro runs: the screen then shows no buttons over things that are not there yet.
//   act(id)   the player pressed spot `id`. Return { result: 'right' | 'wrong' | 'more', say?: { n, x, y } }. The step alone
//             decides; it plays the right or wrong motion itself. The screen shows the words of ctx.step.try.
//   code()    the Java line to show next to the paper, or null. busy() is true while a motion the player must not interrupt runs.
const PICK_Y = 1.0;

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const options = step.try.options; // ["3", "Sunny", "C"]; a pick spot's id is the option's text
  const xs = [-3.7, -0.3, 3.1];
  let ready = false;
  let solved = false;
  let flying = 0; // motions of the player's clicks still running

  // 3 things, each with a hanging tag that carries its value
  const things = options.map((text, i) => {
    const x = xs[i];
    const z = 0.1;
    let thing;
    if (i === 0) thing = k.nest({ eggs: 3, x, z, s: 1.7 }); // a nest with 3 eggs
    else if (i === 1) thing = k.sign('', 2.3, 1.0, { post: 1.5, x, z, bg: '#E9D9B6' }); // a name sign, left blank: the tag says the name
    else thing = k.flagpole({ h: 3.7, raised: true, x, z }); // a flag
    const stake = k.hanger(1.9, { x: x + 1.55, z: z + 0.9 });
    const tag = k.tag(text, { string: 0.5, parent: stake.tip });
    tag.root.rotation.x = -1.45; // lifted toward the player until it swings down
    tag.root.visible = false;
    thing.root.visible = false;
    stake.root.visible = false;
    return { text, thing, stake, tag, hit: k.hit(text, `${text}`, () => k.boxOf(thing.root).union(k.boxOf(tag.root)), 0.12) };
  });

  async function intro() {
    for (const t of things) {
      bossy.look({ x: t.thing.root.position.x, y: PICK_Y, z: 0.5 });
      t.stake.root.visible = true;
      await k.drop(t.thing.root, { from: 4.5, delay: 0.1 });
    }
    await k.wait(0.15);
    for (const t of things) {
      t.tag.root.visible = true;
      k.swing(t.tag.root, { x: 0 }, { duration: 0.9 });
      await k.wait(0.3);
    }
    await k.wait(0.6);
    bossy.idle();
    ready = true;
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready ? things.map((t) => t.hit) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const t = things.find((c) => c.text === id);
      if (!t) throw new Error(`value step: no spot "${id}"`);
      if (solved) return { result: id === step.try.answer ? 'right' : 'wrong' };
      bossy.look({ x: t.thing.root.position.x, y: PICK_Y, z: 0.5 });
      if (id !== step.try.answer) {
        flying++;
        k.shake(t.thing.root, { amp: 0.1, axis: 'z' }).then(() => flying--);
        return { result: 'wrong' };
      }
      solved = true;
      flying++;
      Promise.all([k.glow(t.thing.root, { w: 3.2, d: 2.6 }), bossy.cheer(1.2)]).then(() => {
        flying--;
        bossy.idle();
      });
      return { result: 'right' };
    },
    code: () => null,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
