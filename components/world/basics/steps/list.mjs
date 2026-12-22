// Step 12 "A list that grows" (id: list). A little wooden train with the name plate animals and 2 wagons, Hen and Cow. Beside the track 3
// animals wait: Goat, Pig and Sheep. Add step: the player clicks an animal (a spot's id is its name); it hops up, a new wagon rolls in and
// couples onto the end of the train with a clack, the animal lands in it and the count board goes 1 up. After try.target (2) animals the
// answer is 'right'; the first one answers 'more'. The count board shows only the number (the model of words.json has no word for it).
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Draw calls: a part made of many block meshes is merged into 1 mesh once it no longer moves in pieces (the budget is 80 calls a view).
const freezeInto = (THREE, root, material) => {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const geos = [];
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh && o.material === material) {
      meshes.push(o);
      geos.push(o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    }
  });
  const merged = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  if (!merged) throw new Error('basics step: the parts could not be merged (different attributes)');
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  meshes.forEach((m) => m.removeFromParent());
  root.add(mesh);
  return mesh;
};

const S = 0.8; // the whole train and its animals are drawn at this scale so that 4 wagons fit the view
const TRACK_Z = -0.2;
const ENGINE_X = 3.5;
const SLOTS = [1.38, -0.46, -2.3, -4.14]; // x of the wagons, front to back
const WAIT_X = { Goat: -3.5, Pig: -1.3, Sheep: 0.9 };
const WAIT_Z = 2.2;
const FLOOR = 0.5 * S; // y of an animal standing in a wagon

export function createStep(ctx) {
  const { kit: k, bossy, step } = ctx;
  const { THREE, EASE } = k;
  const names = step.try.options; // ["Goat", "Pig", "Sheep"]
  const target = step.try.target; // 2
  let ready = false;
  let solved = false;
  let added = 0;
  let joined = 0;
  let lastAdded = null; // the animal the player added last: the code line names it
  let flying = 0;
  let chain = Promise.resolve();

  // the track: 2 rails and the sleepers across them
  const track = k.mk((b) => {
    for (let x = -5.4; x < 5.2; x += 0.62) b.box(x, 0, TRACK_Z - 0.75, x + 0.34, 0.07, TRACK_Z + 0.75, k.col(0x5e4129, 0.04));
    for (const dz of [-0.55, 0.55]) b.box(-5.4, 0.07, TRACK_Z + dz - 0.05, 5.2, 0.14, TRACK_Z + dz + 0.05, k.col(0x9aa1a8, 0.03));
  }, k.M, false);
  k.group.add(track);
  track.visible = false;

  const engine = k.engine('animals', { x: ENGINE_X, z: TRACK_Z, s: S });
  engine.root.visible = false;
  const seatAnimal = (animal, x) => {
    animal.root.position.set(x, FLOOR, TRACK_Z);
    animal.root.rotation.y = Math.PI / 2;
  };
  const wagons = []; // { root, animal }
  const addWagon = (text, x, animal) => {
    const w = k.wagon(text, { x, z: TRACK_Z, s: S });
    seatAnimal(animal, x);
    const entry = { w, animal };
    wagons.push(entry);
    return entry;
  };
  const frozen = []; // the merged meshes (freed with the step)
  const hen = k.hen({ s: 1.25 });
  const cow = k.cow({ s: S });
  const first = [addWagon('Hen', SLOTS[0], hen), addWagon('Cow', SLOTS[1], cow)];
  first.forEach((e) => {
    e.w.root.visible = false;
    e.animal.root.visible = false;
  });
  hen.root.rotation.y = Math.PI / 2;
  // nothing in this step moves an animal in pieces, so each is 1 mesh
  for (const e of first) frozen.push(freezeInto(THREE, e.animal.root, k.M));

  // the animals that wait beside the track, each with a name plate on the bench
  const waiting = names.map((name) => {
    const x = WAIT_X[name];
    const kind = { Goat: 'goat', Pig: 'pig', Sheep: 'sheep' }[name];
    const animal = k.animal(kind, { x, z: WAIT_Z, s: S });
    animal.root.rotation.y = Math.PI / 2;
    const plate = k.plate(name, 1.5, 0.55, { bg: '#FFD27A', size: 0.34, bodyHex: 0x4a3323, x, z: WAIT_Z + 1.25 });
    plate.root.rotation.x = -0.2;
    animal.root.visible = false;
    plate.root.visible = false;
    frozen.push(freezeInto(THREE, animal.root, k.M));
    const hit = k.hit(name, name, () => new THREE.Box3(new THREE.Vector3(x - 0.95, 0, WAIT_Z - 0.7), new THREE.Vector3(x + 0.95, 1.9, WAIT_Z + 1.6)), 0);
    return { name, animal, plate, hit, taken: false, x };
  });

  const count = k.flipBoard('2', { x: 3.4, z: 2.5, w: 1.5, h: 1.0, post: 0.7, mono: true, size: 0.62 });
  count.root.visible = false;

  async function intro() {
    flying++;
    bossy.look({ x: 0, y: 0.8, z: TRACK_Z });
    track.visible = true;
    engine.root.visible = true;
    k.drop(engine.root, { from: 3.5, duration: 0.5 });
    await k.wait(0.2);
    for (const e of first) {
      e.w.root.visible = true;
      k.drop(e.w.root, { from: 3.5, duration: 0.5 });
      await k.wait(0.25);
      k.drop(e.animal.root, { from: 2.5, duration: 0.4, puff: false });
      await k.wait(0.15);
    }
    k.drop(count.root, { from: 3, duration: 0.5 });
    for (const w of waiting) {
      bossy.look({ x: w.x, y: 0.8, z: WAIT_Z });
      w.plate.root.visible = true;
      k.drop(w.animal.root, { from: 3, duration: 0.5 });
      await k.wait(0.22);
    }
    await k.wait(0.4);
    flying--;
    ready = true;
    bossy.idle();
  }

  // 1 animal joins the train
  async function join(w, slot) {
    flying++;
    const a = w.animal;
    bossy.look({ x: w.x, y: 0.8, z: WAIT_Z });
    await k.hop(a.root, { y: a.root.position.y }, { h: 0.7, duration: 0.4, land: false }); // the animal hops up
    const wagon = k.wagon(w.name, { x: -9, z: TRACK_Z, s: S });
    await k.slide(wagon.root, { x: SLOTS[slot] }, { duration: 0.9, ease: EASE.outCubic }); // a new wagon rolls in ...
    k.puff(SLOTS[slot] + 0.85 * S, 0.3, TRACK_Z, 4);
    await k.shake(wagon.root, { axis: 'z', amp: 0.035, duration: 0.3, waves: 3 }); // ... and couples onto the end with a clack
    bossy.look({ x: SLOTS[slot], y: 0.8, z: TRACK_Z });
    await a.hopTo({ x: SLOTS[slot], y: FLOOR, z: TRACK_Z }, { h: 1.5, duration: 0.7 }); // the animal lands in it
    a.root.rotation.y = Math.PI / 2;
    joined++;
    await count.flip(String(2 + joined));
    flying--;
  }

  return {
    enter: () => intro(),
    update() {},
    spots: () => (ready && !solved ? waiting.filter((w) => !w.taken).map((w) => w.hit) : []),
    act(id) {
      if (!ready) return { result: 'more' };
      const w = waiting.find((x) => x.name === id);
      if (!w) throw new Error(`list step: no spot "${id}"`);
      if (w.taken || solved) return { result: 'more' };
      w.taken = true;
      lastAdded = w.name;
      const slot = 2 + added;
      added++;
      chain = chain.then(() => join(w, slot));
      if (added < target) return { result: 'more' };
      solved = true;
      chain = chain.then(() => bossy.cheer(1.2)).then(() => bossy.idle());
      return { result: 'right' };
    },
    // the line with the animal the player just added (the approved line names the first option, Goat)
    code: () => (step.java && lastAdded ? step.java.replace(`"${names[0]}"`, `"${lastAdded}"`) : step.java ?? null),
    busy: () => !ready || flying > 0,
    dispose() {
      bossy.idle();
      frozen.forEach((m) => m.geometry.dispose());
    },
  };
}
