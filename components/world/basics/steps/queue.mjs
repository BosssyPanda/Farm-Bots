// Step 14 "A queue" (id: queue). 4 sheep in a line in front of a water trough, numbered 1 to 4, 1 at the trough. The sheep trot in one behind
// the other. Pick step: the player clicks a sheep (a spot's id is its number); only sheep 1 may drink. It drinks and trots off while the
// others move up 1 place. The numbers stay with the sheep (sheep 2 keeps its 2 as it moves up), so the order stays readable.
const S = 0.95; // the sheep are drawn at this scale so that 4 of them and the trough fit the view
const SLOT_X = [1.9, -0.15, -2.2, -4.25]; // place 0 is at the trough
const Z = 1.1;
const START_X = -9.5;
const TURN = Math.PI / 2; // looks right, toward the trough

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { THREE } = k;
  const options = step.try.options; // ["1", "2", "3", "4"]
  let ready = false;
  let solved = false;
  let flying = 0;

  const trough = k.trough({ x: 4.0, z: Z, ry: TURN });
  trough.root.visible = false;
  const sheep = options.map((n, i) => {
    const animal = k.sheep({ x: START_X, z: Z, s: S });
    animal.root.rotation.y = TURN;
    // the number hangs on the side that faces the player (the sheep's left side, local -x, as it looks right)
    const plate = k.plate(n, 0.95, 0.75, { bg: '#FAF4E6', mono: true, size: 0.52, bodyHex: 0x4a3323, parent: animal.root, x: -0.66, y: 0.6, z: 0 });
    plate.root.rotation.y = -Math.PI / 2;
    animal.root.visible = false;
    return { n, animal, place: i, gone: false };
  });
  const atPlace = (s) => ({ x: SLOT_X[s.place], z: Z });

  async function intro() {
    flying++;
    trough.root.visible = true;
    k.drop(trough.root, { from: 3.5, duration: 0.5 });
    await k.wait(0.3);
    const walks = sheep.map(async (s, i) => {
      await k.wait(i * 0.4);
      s.animal.root.visible = true;
      s.animal.root.position.x = START_X;
      await s.animal.walkTo(atPlace(s), { duration: 2.4, ry: TURN });
    });
    bossy.look({ x: 0, y: 0.8, z: Z });
    await Promise.all(walks);
    await k.wait(0.3);
    flying--;
    ready = true;
    bossy.idle();
  }

  async function drinkAndLeave(s) {
    flying++;
    const a = s.animal;
    await a.nod();
    await k.wait(0.1);
    await a.nod();
    s.gone = true;
    // the others move up 1 place while it trots off toward the player and out to the right
    const rest = sheep.filter((x) => !x.gone);
    rest.forEach((x, j) => {
      x.place = j;
      k.wait(0.25 + j * 0.2).then(() => x.animal.walkTo(atPlace(x), { duration: 0.9, ry: TURN }));
    });
    await a.walkTo({ x: a.root.position.x, z: 3.0 }, { duration: 0.5, faceFront: false });
    await a.walkTo({ x: 7.2, z: 3.0 }, { duration: 1.6, faceFront: false });
    a.root.visible = false;
    await k.wait(0.9);
    flying--;
  }

  const sheepBox = (s) => () => {
    const p = s.animal.root.position;
    return new THREE.Box3(new THREE.Vector3(p.x - 0.95, 0, p.z - 0.6), new THREE.Vector3(p.x + 0.95, 1.5, p.z + 0.65));
  };

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready && !solved ? sheep.filter((s) => !s.gone).map((s) => k.hit(s.n, s.n, sheepBox(s), 0)) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const s = sheep.find((x) => x.n === id);
      if (!s) throw new Error(`queue step: no spot "${id}"`);
      if (solved || s.gone) return { result: 'more' };
      bossy.look({ x: s.animal.root.position.x, y: 0.8, z: Z });
      if (id !== step.try.answer) {
        flying++;
        k.shake(s.animal.root, { amp: 0.1, axis: 'z' }).then(() => flying--);
        return { result: 'wrong' };
      }
      solved = true;
      drinkAndLeave(s).then(() => bossy.cheer(1.0)).then(() => bossy.idle());
      return { result: 'right' };
    },
    code: () => step.java ?? null,
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
    },
  };
}
