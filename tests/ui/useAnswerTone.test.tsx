import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAnswerTone } from "@/components/ui/useAnswerTone";
import type { AnswerTone } from "@/lib/audio/worldAudio";

const handle = vi.hoisted(() => ({ play: vi.fn(), release: vi.fn() }));

vi.mock("@/lib/audio/worldAudio", () => ({
  acquireWorldAudio: () => ({ play: handle.play, windmillTick: () => undefined, update: () => undefined, arm: () => undefined, release: handle.release }),
}));

interface Props {
  readonly outcome: AnswerTone | null;
  readonly tick: unknown;
  readonly scope?: unknown;
}

function mount(initial: Props) {
  return renderHook((props: Props) => useAnswerTone(props.outcome, props.tick, props.scope), { initialProps: initial });
}

beforeEach(() => {
  handle.play.mockClear();
  handle.release.mockClear();
});

describe("useAnswerTone: the soft tone of a right and a wrong answer", () => {
  it("is silent for a result already on the paper when the screen opens", () => {
    mount({ outcome: "right", tick: 1, scope: "step-1" });
    expect(handle.play).not.toHaveBeenCalled();
  });

  it("plays a wrong tone once when a Not yet lands, and again only for the next verdict", () => {
    const view = mount({ outcome: null, tick: "ready", scope: "challenge" });
    view.rerender({ outcome: null, tick: "running", scope: "challenge" });
    expect(handle.play).not.toHaveBeenCalled();
    view.rerender({ outcome: "wrong", tick: "not-yet", scope: "challenge" });
    expect(handle.play).toHaveBeenCalledTimes(1);
    expect(handle.play).toHaveBeenLastCalledWith("wrong");
    view.rerender({ outcome: "wrong", tick: "not-yet", scope: "challenge" });
    expect(handle.play).toHaveBeenCalledTimes(1);
    view.rerender({ outcome: null, tick: "running", scope: "challenge" });
    view.rerender({ outcome: "right", tick: "passed", scope: "challenge" });
    expect(handle.play).toHaveBeenCalledTimes(2);
    expect(handle.play).toHaveBeenLastCalledWith("right");
  });

  it("plays again for the same words said twice (a new verdict object each time)", () => {
    const first = { kind: "wrong" as const, text: "Not yet." };
    const view = mount({ outcome: null, tick: null, scope: 4 });
    view.rerender({ outcome: first.kind, tick: first, scope: 4 });
    view.rerender({ outcome: "wrong", tick: { ...first }, scope: 4 });
    expect(handle.play).toHaveBeenCalledTimes(2);
  });

  it("stays silent when the player moves to another paper, even one with an answer standing", () => {
    const view = mount({ outcome: null, tick: 0, scope: "step-1" });
    view.rerender({ outcome: "right", tick: 1, scope: "step-1" });
    expect(handle.play).toHaveBeenCalledTimes(1);
    view.rerender({ outcome: "right", tick: 3, scope: "step-2" });
    expect(handle.play).toHaveBeenCalledTimes(1);
  });

  it("plays for the right answer after one wrong try (the verdict's lines are a new value each time)", () => {
    const view = mount({ outcome: null, tick: [], scope: "predict" });
    view.rerender({ outcome: "wrong", tick: [{ kind: "bad" }], scope: "predict" });
    view.rerender({ outcome: "right", tick: [{ kind: "ok" }], scope: "predict" });
    expect(handle.play.mock.calls).toEqual([["wrong"], ["right"]]);
  });

  it("gives its handle back when the screen goes", () => {
    const view = mount({ outcome: null, tick: 0 });
    view.unmount();
    expect(handle.release).toHaveBeenCalledTimes(1);
  });
});
