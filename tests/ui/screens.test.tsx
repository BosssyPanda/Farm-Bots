import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SettingsPage, { metadata as settingsMetadata } from "@/app/settings/page";
import { SETTINGS_COPY } from "@/app/settings/copy";
import TitlePage, { metadata as titleMetadata } from "@/app/title/page";
import { TITLE_COPY } from "@/app/title/copy";
import { SHELL_COPY } from "@/components/screens/copy";
import { getSettings, resetSettings } from "@/lib/stores/settings";

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));

afterEach(() => {
  resetSettings();
});

describe("/title", () => {
  it("shows the poster title, Play to the map and Settings, with no top bar", () => {
    render(<TitlePage />);
    expect(screen.getByRole("heading", { level: 1, name: TITLE_COPY.heading })).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: TITLE_COPY.play })).toHaveAttribute("href", "/map");
    expect(within(main).getByRole("link", { name: TITLE_COPY.settings })).toHaveAttribute("href", "/settings");
    expect(screen.queryByRole("banner")).toBeNull();
    expect(titleMetadata.title).toBe(TITLE_COPY.pageTitle);
  });
});

describe("/settings", () => {
  it("marks Settings as the current page and says settings reset on reload", () => {
    render(<SettingsPage />);
    expect(screen.getByRole("heading", { level: 1, name: SETTINGS_COPY.heading })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: SHELL_COPY.nav.settings })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText(SETTINGS_COPY.resetNote)).toBeInTheDocument();
    expect(settingsMetadata.title).toBe(SETTINGS_COPY.pageTitle);
  });

  it("switches the motion override", () => {
    render(<SettingsPage />);
    const group = screen.getByRole("radiogroup", { name: SETTINGS_COPY.motion.label });
    fireEvent.click(within(group).getByRole("radio", { name: SETTINGS_COPY.motion.options.reduce }));
    expect(getSettings().motion).toBe("reduce");
    fireEvent.click(within(group).getByRole("radio", { name: SETTINGS_COPY.motion.options.full }));
    expect(getSettings().motion).toBe("full");
  });

  it("steps the text size by 10 percent and applies it to the page at once", () => {
    render(<SettingsPage />);
    const slider = screen.getByRole("slider", { name: SETTINGS_COPY.textSize });
    expect(slider).toHaveAttribute("aria-valuetext", "100%");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(getSettings().textScale).toBe(110);
    expect(document.documentElement.style.fontSize).toBe("110%");
    fireEvent.keyDown(slider, { key: "End" });
    expect(getSettings().textScale).toBe(150);
  });

  it("mutes and sets each bus volume", () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole("switch", { name: SETTINGS_COPY.mute }));
    expect(getSettings().muted).toBe(true);
    const music = screen.getByRole("slider", { name: SETTINGS_COPY.buses.music });
    expect(music).toHaveAttribute("aria-valuetext", "60%");
    fireEvent.keyDown(music, { key: "ArrowLeft" });
    expect(getSettings().volumes.music).toBeCloseTo(0.55, 10);
    for (const bus of ["sfx", "voice", "ambient"] as const) {
      expect(screen.getByRole("slider", { name: SETTINGS_COPY.buses[bus] })).toBeInTheDocument();
    }
  });
});
