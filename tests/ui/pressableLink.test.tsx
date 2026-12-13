import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PressableLink } from "@/components/ui/PressableLink";
import { ProgressRing } from "@/components/ui/ProgressRing";

const sfx = vi.hoisted(() => ({ playSfx: vi.fn(), unlock: vi.fn(async () => "running") }));
vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => sfx }));

beforeEach(() => {
  sfx.playSfx.mockClear();
});

describe("PressableLink", () => {
  it("is a real link with the focus ring and the tactile face", () => {
    render(<PressableLink href="/map" variant="primary">Play</PressableLink>);
    const link = screen.getByRole("link", { name: "Play" });
    expect(link).toHaveAttribute("href", "/map");
    expect(link.className).toContain("focus-visible:focus-ring");
    expect(link).toHaveAttribute("data-variant", "primary");
    expect(link).toHaveAttribute("data-state", "rest");
  });

  it("presses with the click on pointer down and on Enter, but not on Space, which scrolls", () => {
    render(<PressableLink href="/settings">Settings</PressableLink>);
    const link = screen.getByRole("link", { name: "Settings" });
    fireEvent.pointerDown(link, { button: 0, pointerType: "mouse" });
    expect(link).toHaveAttribute("data-state", "pressed");
    expect(sfx.playSfx).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(link);
    expect(link).toHaveAttribute("data-state", "rest");
    fireEvent.keyDown(link, { key: " " });
    expect(link).toHaveAttribute("data-state", "rest");
    fireEvent.keyDown(link, { key: "Enter" });
    expect(link).toHaveAttribute("data-state", "pressed");
    expect(sfx.playSfx).toHaveBeenCalledTimes(2);
  });

  it("passes aria-current through", () => {
    render(
      <PressableLink href="/map" variant="ghost" aria-current="page">
        Map
      </PressableLink>,
    );
    expect(screen.getByRole("link", { name: "Map" })).toHaveAttribute("aria-current", "page");
  });
});

describe("ProgressRing", () => {
  it("draws done of total as an arc and stays hidden from assistive tech", () => {
    const { container } = render(<ProgressRing done={3} total={12} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("width", "32");
    expect(svg).toHaveAttribute("data-progress", "3/12");
    expect(container.querySelectorAll("circle")).toHaveLength(2);
  });

  it("draws only the track at 0 and rejects impossible counts", () => {
    const { container } = render(<ProgressRing done={0} total={5} />);
    expect(container.querySelectorAll("circle")).toHaveLength(1);
    expect(() => render(<ProgressRing done={6} total={5} />)).toThrow(RangeError);
    expect(() => render(<ProgressRing done={0} total={0} />)).toThrow(RangeError);
  });
});
