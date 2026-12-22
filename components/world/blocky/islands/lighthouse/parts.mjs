// The building scripts the island's plan takes as parameters (plan.mjs imports none), in one place, so the island worker imports one module.
// D26: new in the game (the sample's index.js wired these inline).
import * as towerA from './buildings/lighthouseA.mjs';
import * as deckB from './buildings/signalDeck.mjs';
import * as propsMod from './buildings/lhProps.mjs';
import * as cottageMod from './buildings/keeperCottage.mjs';
import * as boathouseMod from './buildings/boathouseJetty.mjs';
import * as outMod from './buildings/outbuildings.mjs';

export const BUILD_PARTS = {
  lighthouse: towerA.build,
  deck: deckB.build,
  truthBoard: deckB.truthBoard,
  cottage: cottageMod.build,
  boathouse: boathouseMod.build,
  mast: outMod.mast,
  foghorn: outMod.foghorn,
  workshop: outMod.workshop,
  props: { lampPost: propsMod.lampPost, seaPine: propsMod.seaPine, scatter: propsMod.scatter, isletProps: propsMod.isletProps },
};
