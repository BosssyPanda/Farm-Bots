import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SkyPlate, SoundPlate, type SkyPlateProps } from "@/components/screens/kit/Plates";

const base: SkyPlateProps = {
  open: true,
  onToggle: () => undefined,
  time: "golden",
  onTime: () => undefined,
  cycle: false,
  onCycle: () => undefined,
  weather: "clear",
  onWeather: () => undefined,
};

describe("sky plate", () => {
  it("closed: the panel is inert and the button says collapsed", () => {
    render(<SkyPlate {...base} open={false} />);
    expect(screen.getByRole("button", { name: "Sky" })).toHaveAttribute("aria-expanded", "false");
    // jsdom does not apply inert to the accessibility tree, so the attribute is the check.
    expect(screen.getByRole("dialog", { name: "Sky and weather", hidden: true })).toHaveAttribute("inert");
  });

  it("open: shows four time presets, the cycle switch and two weathers", () => {
    render(<SkyPlate {...base} time="dusk" />);
    const time = screen.getByRole("radiogroup", { name: "Time of day" });
    expect(time.querySelectorAll('[role="radio"]')).toHaveLength(4);
    expect(screen.getByRole("radio", { name: "Dusk" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Golden hour" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Day cycle" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("radiogroup", { name: "Weather" }).querySelectorAll('[role="radio"]')).toHaveLength(2);
  });

  it("reports choices and moves with the arrow keys", () => {
    const onTime = vi.fn();
    const onWeather = vi.fn();
    const onCycle = vi.fn();
    render(<SkyPlate {...base} onTime={onTime} onWeather={onWeather} onCycle={onCycle} />);
    fireEvent.click(screen.getByRole("radio", { name: "Night" }));
    expect(onTime).toHaveBeenCalledWith("night");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Golden hour" }), { key: "ArrowRight" });
    expect(onTime).toHaveBeenCalledWith("day");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Clear" }), { key: "End" });
    expect(onWeather).toHaveBeenCalledWith("rain");
    fireEvent.click(screen.getByRole("switch", { name: "Day cycle" }));
    expect(onCycle).toHaveBeenCalledWith(true);
  });

  it("keeps one tab stop per group", () => {
    render(<SkyPlate {...base} time="day" />);
    const stops = screen.getAllByRole("radio").filter((radio) => radio.getAttribute("tabindex") === "0");
    expect(stops.map((radio) => radio.textContent)).toEqual(["Day", "Clear"]);
  });
});

describe("sound plate", () => {
  it("shows pressed when muted and toggles", () => {
    const onToggle = vi.fn();
    const { rerender } = render(<SoundPlate muted={false} onToggle={onToggle} />);
    const button = screen.getByRole("button", { name: "Mute sound" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<SoundPlate muted onToggle={onToggle} />);
    expect(screen.getByRole("button", { name: "Mute sound" })).toHaveAttribute("aria-pressed", "true");
  });
});
