// @vitest-environment jsdom
// The page of the growing tree draws before the save is read and before the tree's code is there: whatever comes first, the tree
// must end up with the player's own blossoms, on the branch they work on.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SkillMapScreen } from "@/components/screens/skills/SkillMapScreen";
import { createFixtureKit } from "@/lib/ui/run/kit";
import { skillState, type SkillIslandFacts } from "@/lib/ui/skillTree";
import { freshSave, withObjective } from "./lib/runFixtures";

vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));
vi.mock("@/lib/audio/worldAudio", () => ({ acquireWorldAudio: () => ({ play: () => undefined, release: () => undefined }) }));

const { registry } = createFixtureKit({ delayMs: 0 });
const ISLANDS: readonly SkillIslandFacts[] = [{ id: "home-farm", name: "Home Farm" }];
const EMPTY = skillState(null, null, ISLANDS);
const PASSED = skillState(withObjective(freshSave(), "first-sprout", { status: "passed" }), registry, ISLANDS);

/** The tree's code, there when `arrive` is called. */
function rig() {
  const scene = { branch: 0, setLooks: vi.fn(), goTo: vi.fn(), queueBlooms: vi.fn(), highlight: vi.fn(), frame: vi.fn(), hold: vi.fn(), stats: vi.fn(), dispose: vi.fn() };
  const mount = vi.fn((options: { looks: readonly { states: readonly string[] }[]; branch: number }) => (void options, scene));
  let arrive: () => void = () => undefined;
  const loadScene = () => new Promise<never>((resolve) => (arrive = () => resolve({ mountSkillScene: mount } as never)));
  return { scene, mount, loadScene, arrive: () => act(async () => arrive()) };
}
afterEach(cleanup);

describe("the tree and the saved progress", () => {
  it("shows what is passed when the save was read before the tree's code came", async () => {
    const { mount, loadScene, arrive } = rig();
    const page = render(<SkillMapScreen state={EMPTY} ready={false} initialBranch={0} loadScene={loadScene as never} />);
    page.rerender(<SkillMapScreen state={PASSED} ready initialBranch={0} loadScene={loadScene as never} />);
    await arrive();
    expect(mount).toHaveBeenCalledTimes(1);
    expect(mount.mock.calls[0]?.[0].looks[0]?.states.slice(0, 2)).toEqual(["passed", "next"]);
  });

  it("shows what is passed when the tree's code came first", async () => {
    const { scene, mount, loadScene, arrive } = rig();
    const page = render(<SkillMapScreen state={EMPTY} ready={false} initialBranch={0} loadScene={loadScene as never} />);
    await arrive();
    expect(mount.mock.calls[0]?.[0].looks[0]?.states[0]).toBe("todo");
    page.rerender(<SkillMapScreen state={PASSED} ready initialBranch={0} loadScene={loadScene as never} />);
    expect(scene.setLooks.mock.lastCall?.[0][0].states.slice(0, 2)).toEqual(["passed", "next"]);
  });

  it("opens on the island the player works on, also when the save is read later", async () => {
    const { scene, mount, loadScene, arrive } = rig();
    const page = render(<SkillMapScreen state={EMPTY} ready={false} initialBranch={0} loadScene={loadScene as never} />);
    page.rerender(<SkillMapScreen state={PASSED} ready initialBranch={1} loadScene={loadScene as never} />);
    await arrive();
    expect(mount.mock.calls[0]?.[0].branch).toBe(1);
    expect(scene.goTo.mock.calls.every(([branch]) => branch === 1)).toBe(true);
  });
});
