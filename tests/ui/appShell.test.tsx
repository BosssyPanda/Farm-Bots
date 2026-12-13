import { act, render, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell, type AppShellProps } from "@/components/screens/AppShell";
import { SHELL_COPY } from "@/components/screens/copy";
import { resetSettings, setTextScale } from "@/lib/stores/settings";

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));

afterEach(() => {
  resetSettings();
});

/** What the browser can focus with Tab, in DOM order. */
const TABBABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';
const GAME = "Game content";

function renderShell(props: Omit<AppShellProps, "children"> = {}): ReturnType<typeof render> {
  const page: ReactElement = (
    <AppShell {...props}>
      <p>{GAME}</p>
    </AppShell>
  );
  return render(page);
}

describe("AppShell", () => {
  it("puts the skip link first in the tab order, pointing at main#main", () => {
    const { container } = renderShell({ current: "map", barContent: <button type="button">Bar action</button> });
    const skip = screen.getByRole("link", { name: SHELL_COPY.skipLink });
    expect(container.querySelector(TABBABLE)).toBe(skip);
    expect(skip).toHaveAttribute("href", "#main");
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main");
    expect(main).toHaveAttribute("tabindex", "-1");
  });

  it("shows the top bar: the wordmark to /map, Map and Settings with the current page marked, and the slot", () => {
    renderShell({ current: "settings", barContent: <span>Bar slot</span> });
    const banner = screen.getByRole("banner");
    expect(within(banner).getByRole("link", { name: SHELL_COPY.wordmark })).toHaveAttribute("href", "/map");
    const nav = within(banner).getByRole("navigation", { name: SHELL_COPY.navLabel });
    const map = within(nav).getByRole("link", { name: SHELL_COPY.nav.map });
    const settings = within(nav).getByRole("link", { name: SHELL_COPY.nav.settings });
    expect(map).toHaveAttribute("href", "/map");
    expect(map).not.toHaveAttribute("aria-current");
    expect(settings).toHaveAttribute("href", "/settings");
    expect(settings).toHaveAttribute("aria-current", "page");
    expect(within(banner).getByText("Bar slot")).toBeInTheDocument();
  });

  it("leaves the top bar out on request (the title poster)", () => {
    renderShell({ topBar: false });
    expect(screen.queryByRole("banner")).toBeNull();
    expect(screen.getByRole("main")).toContainElement(screen.getByText(GAME));
  });

  it("below 1024 px keeps main visible with the notice inside it and hides only the game content, in CSS alone", () => {
    renderShell({ current: "map" });
    const main = screen.getByRole("main");
    const notice = main.querySelector('section[data-fb-notice="narrow-viewport"]');
    expect(notice).not.toBeNull();
    expect(within(main).getByRole("heading", { level: 1, name: SHELL_COPY.notice })).toBeInTheDocument();
    expect(notice?.className).toMatch(/(^|\s)laptop:hidden(\s|$)/);
    expect(main.className).not.toContain("hidden");
    expect(screen.getByText(GAME).parentElement?.className).toContain("max-laptop:hidden");
    expect(screen.getByRole("banner").className).toContain("max-laptop:hidden");
    expect(screen.getByRole("link", { name: SHELL_COPY.skipLink }).className).toContain("max-laptop:hidden");
  });

  it("applies the text size to <html> while mounted and removes it on unmount", () => {
    setTextScale(130);
    const { unmount } = renderShell();
    expect(document.documentElement.style.fontSize).toBe("130%");
    act(() => setTextScale(110));
    expect(document.documentElement.style.fontSize).toBe("110%");
    unmount();
    expect(document.documentElement.style.fontSize).toBe("");
  });
});
