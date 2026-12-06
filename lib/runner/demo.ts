import type { JavaRunner } from "./index";
import type { ObjectiveCatalog, RunResponse } from "../types";
import { emptyFarmState, TICK_LIMIT } from "./response";
import prebuiltCatalog from "../objectiveCatalog.generated.json";

// Used on the deployed demo (Vercel), where running untrusted Java would require
// a Sandbox that installs a JDK per run (~60s). Instead of hanging, Run returns
// instantly with a friendly notice. The objective catalog is served from a
// prebuilt JSON (regenerate with: java -cp build/engine Runner --catalog) so the
// lessons/drills/farm all load fast without a JVM.
const DEMO_NOTICE =
  "This deployed demo doesn't run your code yet — running Java safely needs a local JDK. " +
  "Clone the repo and run `npm run dev` to execute your Strategy and watch the drone work. " +
  "Everything else here — lessons, drills, the farm, and the soundtrack — works live.";

export class DemoRunner implements JavaRunner {
  async run(): Promise<RunResponse> {
    return {
      ok: false,
      compiled: false,
      compileErrors: "",
      runtimeError: "",
      notice: DEMO_NOTICE,
      stdout: "",
      ticks: 0,
      tickLimit: TICK_LIMIT,
      frames: [],
      farmState: emptyFarmState(),
      objective: { id: "", concept: "", checks: [], passed: false },
      unlocked: [],
      concepts: {},
    };
  }

  async catalog(): Promise<ObjectiveCatalog> {
    return prebuiltCatalog as ObjectiveCatalog;
  }
}
