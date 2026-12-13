/**
 * /dev/playback's replay: one envelope, two replays of its run from the free-plot start. /dev/world now uses
 * useRunReplay; createDevReplay goes once /dev/playback does too (deletion candidate, brief-world-w4 step 5).
 */
import type { DevEnvelope } from "@/app/dev/playback/envelopes";
import { FarmModel } from "@/lib/sim/farmModel";
import { FREE_PLOT_START } from "@/lib/sim/types";

/** One envelope's replay: `clock` is what the playback store moves, `display` follows the page's frame. */
export interface DevReplay {
  readonly envelope: DevEnvelope;
  readonly clock: FarmModel;
  readonly display: FarmModel;
}

export function createDevReplay(envelope: DevEnvelope): DevReplay {
  return {
    envelope,
    clock: new FarmModel(envelope.run.frames, FREE_PLOT_START),
    display: new FarmModel(envelope.run.frames, FREE_PLOT_START),
  };
}

export function firstEnvelope(envelopes: ReadonlyArray<DevEnvelope>): DevEnvelope {
  const first = envelopes[0];
  if (first === undefined) throw new Error("a dev replay page needs at least one envelope");
  return first;
}

export function findEnvelope(envelopes: ReadonlyArray<DevEnvelope>, name: string): DevEnvelope {
  const found = envelopes.find((envelope) => envelope.name === name);
  if (found === undefined) throw new Error(`no envelope is named ${name}`);
  return found;
}
