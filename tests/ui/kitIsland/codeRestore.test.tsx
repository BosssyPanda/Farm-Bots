import { act, fireEvent, render as plainRender, screen, waitFor, within } from "@testing-library/react";
import { renderWithKit } from "../lib/fixtureKitProvider";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevIslandPage from "@/app/dev/island/[id]/page";
import { KIT_COPY, xpGain } from "@/components/screens/kit/copy";
import { LevelSign } from "@/components/screens/kit/Signs";
import { detachPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { markRunShown } from "@/lib/stores/runShown";
import { selectSessionPhase, useSessionStore } from "@/lib/stores/session";
import { setMotionOverride } from "@/lib/stores/settings";
import type { Save, SavedCode } from "@/lib/save/types";
import { challengeIn, type KitChallenge } from "@/lib/ui/kit/challenge";
import { fixtureChallenges } from "@/lib/ui/kit/fixtureChallenges";
import { openingFiles } from "@/lib/ui/kit/openingCode";
import { getFixtureKit } from "@/lib/ui/run/kit";
import { setTestKit } from "../lib/kitMock";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf } from "../lib/runFixtures";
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
/** Monaco never downloads here: the clipboard keeps its static code and the textarea over it. */
vi.mock("@monaco-editor/react", () => ({ loader: { config: vi.fn(), init: vi.fn(() => new Promise(() => undefined)) } }));

const DEV = fixtureChallenges("home-farm");
const SPROUT = challengeIn(DEV, "first-sprout");
const SUBMITTED = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\n";
const page = { params: Promise.resolve({ id: "home-farm" }), searchParams: Promise.resolve({}) };
const clipboard = () => screen.getByRole("complementary", { name: "Strategy.java" });
const resultsCard = () => screen.getByRole("dialog", { name: KIT_COPY.resultsTitle, hidden: true });

/** The XP total in the FIXTURE kit's own save (its controller is backend's, so a pass pays real XP). */
function totalXp(): number {
  const save = getFixtureKit().saveStore.getSnapshot().save;
  if (save === null) throw new Error("the FIXTURE kit has no save");
  return save.xp.total;
}

/** Runs the open challenge on the FIXTURE kit (a pass) and plays its replay to the end; under Reduce the card opens at once. */
async function passOpenChallenge(): Promise<void> {
  const slot = document.querySelector<HTMLElement>('[data-kit-part="run"]');
  if (slot === null) throw new Error("the Run plank is not on the page");
  const run = within(slot).getByRole("button");
  await waitFor(() => expect(run).toHaveAttribute("aria-disabled", "false"));
  fireEvent.click(run);
  await waitFor(() => expect(selectSessionPhase(useSessionStore.getState())).toBe("playing"));
  act(() => {
    usePlaybackStore.setState({ playing: true, cause: "clock", frameIndex: 3, frameCount: 5 });
    usePlaybackStore.setState({ playing: false, cause: "clock", frameIndex: 4, frameCount: 5 });
    markRunShown(usePlaybackStore.getState().target);
  });
  expect(resultsCard()).not.toHaveAttribute("inert");
}

function editable(challenge: Pick<KitChallenge, "id" | "starter">): string {
  const file = challenge.starter.find((candidate) => !candidate.readOnly);
  if (file === undefined) throw new Error(`challenge "${challenge.id}" has no editable file`);
  return file.name;
}

function savedCode(challenge: KitChallenge, code: SavedCode): Save {
  const save = freshSave();
  return { ...save, code: { ...save.code, [challenge.id]: code } };
}

const submitted = (challenge: KitChallenge, content = SUBMITTED): SavedCode => ({
  wrapper: challenge.wrapper,
  files: challenge.starter.map((file) => (file.readOnly ? { name: file.name, content: file.content } : { name: file.name, content })),
});

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  vi.restoreAllMocks();
  detachPlayback();
  resetShellState();
  window.history.replaceState(null, "", "/");
});

describe("openingFiles: a challenge opens on its last submitted code, else its starter", () => {
  it("waits while the save is read", () => {
    expect(openingFiles(SPROUT, null)).toBeNull();
  });

  it("opens on the starter with no save to read, with no saved code, or with code saved for another wrapper", () => {
    const blocked = snapshotOf(null, { corrupt: { error: { code: "bad-checksum", message: "bad" }, backupKey: null } });
    expect(openingFiles(SPROUT, blocked)).toEqual(SPROUT.starter);
    expect(openingFiles(SPROUT, snapshotOf(freshSave()))).toEqual(SPROUT.starter);
    const otherWrapper = SPROUT.wrapper === "none" ? "strategy-body" : "none";
    expect(openingFiles(SPROUT, snapshotOf(savedCode(SPROUT, { ...submitted(SPROUT), wrapper: otherWrapper })))).toEqual(SPROUT.starter);
  });

  it("opens on the submitted text of each file the player can edit; read-only files stay as the challenge gives them", () => {
    const files = openingFiles(SPROUT, snapshotOf(savedCode(SPROUT, submitted(SPROUT))));
    const name = editable(SPROUT);
    expect(files?.find((file) => file.name === name)?.content).toBe(SUBMITTED);
    expect(files?.filter((file) => file.readOnly)).toEqual(SPROUT.starter.filter((file) => file.readOnly));
  });

  it("opens on the starter when the saved code lacks a file the player can edit", () => {
    const missing: SavedCode = { wrapper: SPROUT.wrapper, files: [{ name: "Other.java", content: SUBMITTED }] };
    expect(openingFiles(SPROUT, snapshotOf(savedCode(SPROUT, missing)))).toEqual(SPROUT.starter);
  });
});

describe("the island kit opens a challenge on its last submitted code", () => {
  it("shows the saved submission on the clipboard when this session has no edits", async () => {
    setTestKit(kitWithStore(fakeSaveStore(snapshotOf(savedCode(SPROUT, submitted(SPROUT))))));
    renderWithKit(await DevIslandPage(page));
    expect(within(clipboard()).getByRole("textbox")).toHaveValue(SUBMITTED);
  });

  it("shows what a pass paid on the sheet's XP chip, and hides the chip on a repeat pass that paid nothing", async () => {
    setMotionOverride("reduce");
    renderWithKit(await DevIslandPage(page));
    const before = totalXp();
    await passOpenChallenge();
    const paid = totalXp() - before;
    expect(paid).toBeGreaterThan(0);
    expect(within(resultsCard()).getByText(xpGain(paid))).toBeVisible();
    fireEvent.click(within(resultsCard()).getByRole("button", { name: KIT_COPY.close }));
    await passOpenChallenge();
    expect(totalXp() - before).toBe(paid);
    // The chip stays in the sheet, hidden, when the pass paid nothing.
    expect(within(resultsCard()).getByText(/^\+\d+ XP$/)).not.toBeVisible();
  });
});

describe("the level sign at the top level", () => {
  it("says Top level with a full bar and no progress range", () => {
    plainRender(<LevelSign level={{ level: 50, xp: 5, xpForNext: 0 }} reduced />);
    expect(screen.getByRole("group", { name: `Level 50, ${KIT_COPY.topLevel}` })).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText(KIT_COPY.topLevel)).toBeInTheDocument();
    expect(document.querySelector<HTMLElement>('[data-kit-part="level"] i')?.getAttribute("style")).toContain("--k: 1");
  });
});
