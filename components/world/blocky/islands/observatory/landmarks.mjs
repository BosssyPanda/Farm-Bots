// The Observatory's landmark, wired to buildings/greatDome.mjs: { build(kit, at, opts), size: [w, d, h] blocks, model (movable parts, metres),
// rest, hidden, parents }. D16: only the Great Dome (option A, the founder's pick); the sample's refractor tower (option B) is not ported.
import * as dome from './buildings/greatDome.mjs';

export const LANDMARK = {
  kind: 'dome',
  build: dome.build,
  size: [20, 20, 25],
  model: dome.DOME_PARTS,
  rest: dome.REST_POSES,
  hidden: dome.HIDDEN_AT_REST,
  parents: { scope: 'yoke', beam: 'scope' },
};
