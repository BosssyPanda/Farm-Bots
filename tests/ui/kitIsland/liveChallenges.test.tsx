import { act, renderHook, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderWithLiveKit } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import IslandPage from "@/app/island/[id]/page";
import { useOpenChallenge } from "@/components/screens/kitIsland/useOpenChallenge";
import { readFileSync } from "node:fs";
import path from "node:path";
import { openChallenge } from "@/lib/stores/session";
import * as content from "@/lib/ui/content";
import { challengeIn } from "@/lib/ui/kit/challenge";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { buildSubmission } from "@/lib/ui/loop";
import { RunKitContext } from "@/lib/ui/run/runKitContext";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf, withObjective } from "../lib/runFixtures";
import { resetShellState, stubShellGlobals } from "../lib/shellEnv";

vi.mock("next/font/local", () => {
  const slugs: Readonly<Record<string, string>> = {
    "--font-display": "pixelify-sans",
    "--font-mono": "jetbrains-mono",
    "--font-fraunces": "fraunces",
    "--font-instrument-sans": "instrument-sans",
    "--font-fredoka": "fredoka",
  };
  return {
    default: (options: { readonly variable?: string }) => {
      const slug = slugs[options.variable ?? ""] ?? "font";
      return { className: `nf-${slug}`, variable: `nf-var-${slug}`, style: { fontFamily: slug } };
    },
  };
});
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("../lib/worldStageMock"));
vi.mock("@/components/world/islands/registry", () => import("../lib/registryMock"));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("../lib/kitMock")).kitModule(importOriginal));
/** Any read of the fixture catalog counts here: the live path must never make one. */
vi.mock("@/lib/ui/content", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ui/content")>();
  const refuse = (name: string) =>
    vi.fn(() => {
      throw new Error(`${name} read the fixture catalog on the live path`);
    });
  return { ...actual, getObjective: refuse("getObjective"), objectivesFor: refuse("objectivesFor") };
});
/** Monaco never downloads here: the clipboard keeps its static code and the textarea over it. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const HOME = kitChallenges("home-farm");
const LATE = ["safe-reading", "bug-hunt", "field-setup", "hay-pyramid", "follow-the-chart", "test-the-packer"];
const pageWith = (query: Record<string, string>) => ({ params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve(query) });

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  vi.restoreAllMocks();
  resetShellState();
});

function editableStarter(id: string): string {
  const file = challengeIn(HOME, id).starter.find((candidate) => !candidate.readOnly);
  if (file === undefined) throw new Error(`challenge "${id}" has no editable file`);
  return file.content;
}

describe("/island/home-farm opens any of its 25 challenges from the real list", () => {
  it("draws challenges 20-25 named by ?challenge=: their goal on the sign and their starter on the clipboard", async () => {
    for (const id of LATE) {
      const { unmount } = renderWithLiveKit(await IslandPage(pageWith({ challenge: id })));
      const challenge = challengeIn(HOME, id);
      expect(screen.getAllByText(challenge.goal ?? "").length).toBeGreaterThan(0);
      const code = within(screen.getByRole("complementary", { name: "Strategy.java" })).getByRole("textbox");
      expect(code).toHaveValue(editableStarter(id));
      unmount();
    }
    expect(content.getObjective).not.toHaveBeenCalled();
    expect(content.objectivesFor).not.toHaveBeenCalled();
  });

  it("opens and builds a run for a challenge the fixture catalog does not hold, without reading it", () => {
    const packer = challengeIn(HOME, "test-the-packer");
    openChallenge(packer);
    const submission = buildSubmission(packer);
    expect(submission).toMatchObject({ objectiveId: "test-the-packer", wrapper: packer.wrapper });
    expect(submission.files.map((file) => file.content)).toEqual(packer.starter.map((file) => file.content));
    expect(content.getObjective).not.toHaveBeenCalled();
  });

  it("keeps the fixture catalog out of every module on the live path (the dev page's list is the one reader)", () => {
    const live = [
      "lib/stores/session.ts",
      "lib/ui/loop.ts",
      "lib/ui/kitChallenges.ts",
      "lib/ui/kit/challenge.ts",
      "components/screens/kitIsland/KitIslandScreen.tsx",
      "components/screens/kitIsland/useKitRun.ts",
      "components/screens/kitIsland/useOpenChallenge.ts",
    ];
    for (const file of live) expect(readFileSync(path.join(process.cwd(), file), "utf8"), file).not.toMatch(/lib\/ui\/content"/);
  });
});

describe("useOpenChallenge: the save decides when ?challenge= names none", () => {
  function wrapperFor(save: ReturnType<typeof freshSave>) {
    const kit = kitWithStore(fakeSaveStore(snapshotOf(save)));
    const getKit = () => kit;
    return function Wrapper({ children }: { readonly children: ReactNode }) {
      return <RunKitContext.Provider value={getKit}>{children}</RunKitContext.Provider>;
    };
  }

  it("opens the first challenge not yet passed, and leaves a bare address bare", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const save = withObjective(freshSave(), "first-sprout", { status: "passed" });
    const { result } = renderHook(() => useOpenChallenge(HOME, null), { wrapper: wrapperFor(save) });
    expect(result.current.challenge.id).toBe("store-the-reading");
    expect(replace).not.toHaveBeenCalled();
  });

  it("falls back the same way for an unknown ?challenge=, and corrects the address with replaceState", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const save = withObjective(freshSave(), "first-sprout", { status: "passed" });
    const { result } = renderHook(() => useOpenChallenge(HOME, "not-a-challenge"), { wrapper: wrapperFor(save) });
    expect(result.current.challenge.id).toBe("store-the-reading");
    expect(replace).toHaveBeenLastCalledWith(null, "", expect.stringMatching(/\?challenge=store-the-reading$/));
  });

  it("keeps the named challenge whatever the save says, and keeps its choice when the save changes", () => {
    const store = fakeSaveStore(snapshotOf(freshSave()));
    const kit = kitWithStore(store);
    const getKit = () => kit;
    const Wrapper = ({ children }: { readonly children: ReactNode }) => <RunKitContext.Provider value={getKit}>{children}</RunKitContext.Provider>;
    const named = renderHook(() => useOpenChallenge(HOME, "hay-pyramid"), { wrapper: Wrapper });
    expect(named.result.current.challenge.id).toBe("hay-pyramid");
    const bare = renderHook(() => useOpenChallenge(HOME, null), { wrapper: Wrapper });
    expect(bare.result.current.challenge.id).toBe("first-sprout");
    act(() => store.set(snapshotOf(withObjective(freshSave(), "first-sprout", { status: "passed" }))));
    expect(bare.result.current.challenge.id).toBe("first-sprout");
    expect(named.result.current.challenge.id).toBe("hay-pyramid");
  });
});
