/**
 * The kit module for screen tests: getFixtureKit() answers the kit a test pins with setTestKit(), else
 * a fresh FIXTURE kit (replies at once) kept until resetTestKit(), which resetShellState() calls:
 *
 *   vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));
 */
import type * as KitModule from "@/lib/ui/run/kit";

type Kit = KitModule.FixtureKit;

let pinned: Kit | null = null;
let fresh: Kit | null = null;

export function setTestKit(kit: Kit): void {
  pinned = kit;
}

export function resetTestKit(): void {
  pinned = null;
  fresh = null;
}

export async function kitModule(importOriginal: <T>() => Promise<T>): Promise<typeof KitModule> {
  const actual = await importOriginal<typeof KitModule>();
  return {
    ...actual,
    getFixtureKit: (): Kit => {
      if (pinned !== null) return pinned;
      fresh ??= actual.createFixtureKit({ delayMs: 0 });
      return fresh;
    },
  };
}
