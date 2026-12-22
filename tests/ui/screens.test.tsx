import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsPage, { metadata as settingsMetadata } from "@/app/settings/page";
import { SETTINGS_COPY } from "@/app/settings/copy";
import RootPage, { metadata as rootMetadata } from "@/app/page";
import TitlePage, { metadata as titleMetadata } from "@/app/title/page";
import { TITLE_COPY } from "@/app/title/copy";
import { SHELL_COPY } from "@/components/screens/copy";
import styles from "@/components/screens/shell.module.css";
import { getSettings } from "@/lib/stores/settings";
import { PREFS_KEY } from "@/lib/ui/prefsStorage";
import { resetShellState, stubShellGlobals } from "./lib/shellEnv";

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock"));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }), usePathname: () => "/title" }));
vi.mock("next/font/local", () => ({ default: (options: { readonly variable?: string }) => ({ className: "nf", variable: options.variable ?? "v", style: { fontFamily: "x" } }) }));

beforeEach(() => {
  stubShellGlobals();
});

afterEach(() => {
  resetShellState();
});

describe("/title", () => {
  it("shows the poster title, Play to the Basics tutorial for a new player, Basics, and Settings, with no top bar", () => {
    render(<TitlePage />);
    expect(screen.getByRole("heading", { level: 1, name: TITLE_COPY.heading })).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(within(main).getByRole("link", { name: TITLE_COPY.play })).toHaveAttribute("href", "/basics");
    expect(within(main).getByRole("link", { name: "Basics" })).toHaveAttribute("href", "/basics?step=1");
    expect(within(main).getByRole("link", { name: TITLE_COPY.settings })).toHaveAttribute("href", "/settings");
    expect(screen.queryByRole("banner")).toBeNull();
    expect(main.className).toContain(styles.flow);
    expect(titleMetadata.title).toBe(TITLE_COPY.pageTitle);
  });
});

describe("/title: Play after the tutorial", () => {
  it("opens the map once the tutorial is finished or skipped, and for a player with progress", () => {
    window.localStorage.setItem("farmbots.basics.v1", JSON.stringify({ v: 1, status: "skipped", step: 3, done: [], carry: null }));
    const { unmount } = render(<TitlePage />);
    expect(within(screen.getByRole("main")).getByRole("link", { name: TITLE_COPY.play })).toHaveAttribute("href", "/map");
    unmount();
    window.localStorage.clear();
    window.localStorage.setItem("farmbots.save.v2", JSON.stringify({ progress: { objectives: { a: {} } } }));
    render(<TitlePage />);
    expect(within(screen.getByRole("main")).getByRole("link", { name: TITLE_COPY.play })).toHaveAttribute("href", "/map");
  });
});

describe("/ (founder answer line 157: the root address opens the remake)", () => {
  it("shows the title screen, with the title page's own page title", () => {
    render(<RootPage />);
    expect(screen.getByRole("heading", { level: 1, name: TITLE_COPY.heading })).toBeInTheDocument();
    expect(within(screen.getByRole("main")).getByRole("link", { name: TITLE_COPY.play })).toHaveAttribute("href", "/basics");
    expect(rootMetadata).toBe(titleMetadata);
  });
});

describe("/settings", () => {
  it("marks Settings as the current page and says settings are saved in this browser", async () => {
    render(await SettingsPage({}));
    expect(screen.getByRole("heading", { level: 1, name: SETTINGS_COPY.heading })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: SHELL_COPY.nav.settings })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("status")).toHaveTextContent(SETTINGS_COPY.savedNote);
    expect(screen.getByRole("main").className).toContain(styles.flow);
    expect(settingsMetadata.title).toBe(SETTINGS_COPY.pageTitle);
  });

  it("opened from an island (?island=), offers Back to the game to that island; an unknown value offers nothing", async () => {
    render(await SettingsPage({ searchParams: Promise.resolve({ island: "market-town" }) }));
    expect(screen.getByRole("link", { name: SETTINGS_COPY.backToGame })).toHaveAttribute("href", "/island/market-town");
    cleanup();
    render(await SettingsPage({ searchParams: Promise.resolve({ island: "../map" }) }));
    expect(screen.queryByRole("link", { name: SETTINGS_COPY.backToGame })).toBeNull();
  });

  it("says beforehand that the next change replaces unreadable saved settings, then saves that change", async () => {
    window.localStorage.setItem(PREFS_KEY, "{not json");
    render(await SettingsPage({}));
    expect(getSettings().prefsStatus).toBe("unreadable");
    expect(screen.getByRole("status")).toHaveTextContent(SETTINGS_COPY.unreadableNote);
    expect(window.localStorage.getItem(PREFS_KEY)).toBe("{not json");
    fireEvent.click(screen.getByRole("switch", { name: SETTINGS_COPY.mute }));
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null")).toMatchObject({ v: 1, muted: true });
    expect(screen.getByRole("status")).toHaveTextContent(SETTINGS_COPY.savedNote);
  });

  it("says changes last until reload where the browser refuses storage, and still applies them", async () => {
    const denied = (): never => {
      throw new DOMException("denied", "SecurityError");
    };
    const reads = vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
    const writes = vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
    try {
      render(await SettingsPage({}));
      expect(getSettings().prefsStatus).toBe("unavailable");
      expect(screen.getByRole("status")).toHaveTextContent(SETTINGS_COPY.unavailableNote);
      expect(SETTINGS_COPY.unavailableNote).toBe("This browser does not allow saving settings, so changes last until you reload.");
      fireEvent.click(screen.getByRole("switch", { name: SETTINGS_COPY.mute }));
      expect(getSettings()).toMatchObject({ muted: true, prefsStatus: "unavailable" });
      expect(screen.getByRole("status")).toHaveTextContent(SETTINGS_COPY.unavailableNote);
    } finally {
      reads.mockRestore();
      writes.mockRestore();
    }
  });

  it("saves a change in this browser at once", async () => {
    render(await SettingsPage({}));
    fireEvent.click(screen.getByRole("switch", { name: SETTINGS_COPY.mute }));
    expect(JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "null")).toMatchObject({ v: 1, muted: true });
    expect(getSettings().prefsStatus).toBe("stored");
  });

  it("switches the motion override", async () => {
    render(await SettingsPage({}));
    const group = screen.getByRole("radiogroup", { name: SETTINGS_COPY.motion.label });
    fireEvent.click(within(group).getByRole("radio", { name: SETTINGS_COPY.motion.options.reduce }));
    expect(getSettings().motion).toBe("reduce");
    fireEvent.click(within(group).getByRole("radio", { name: SETTINGS_COPY.motion.options.full }));
    expect(getSettings().motion).toBe("full");
  });

  it("steps the text size by 10 percent and applies it to the page at once", async () => {
    render(await SettingsPage({}));
    const slider = screen.getByRole("slider", { name: SETTINGS_COPY.textSize });
    expect(slider).toHaveAttribute("aria-valuetext", "100%");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(getSettings().textScale).toBe(110);
    expect(document.documentElement.style.fontSize).toBe("110%");
    fireEvent.keyDown(slider, { key: "End" });
    expect(getSettings().textScale).toBe(150);
  });

  it("mutes and sets each bus volume", async () => {
    render(await SettingsPage({}));
    fireEvent.click(screen.getByRole("switch", { name: SETTINGS_COPY.mute }));
    expect(getSettings().muted).toBe(true);
    const music = screen.getByRole("slider", { name: SETTINGS_COPY.buses.music });
    expect(music).toHaveAttribute("aria-valuetext", "30%");
    fireEvent.keyDown(music, { key: "ArrowLeft" });
    expect(getSettings().volumes.music).toBeCloseTo(0.25, 10);
    for (const bus of ["sfx", "voice", "ambient"] as const) {
      expect(screen.getByRole("slider", { name: SETTINGS_COPY.buses[bus] })).toBeInTheDocument();
    }
  });
});
