import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import DevUiPage from "@/app/dev/ui/page";
import { RADIUS_CLASSES, SHADOW_CLASSES, TYPE_CLASSES } from "@/app/dev/ui/TypeAndDepth";
import { GALLERY_COPY } from "@/app/dev/ui/copy";
import { ICON_NAMES } from "@/components/icons/paths";
import { deriveTheme } from "@/lib/design/theme.mjs";
import tokens from "@/lib/design/tokens.json";
import { compileSystem, loadSystem, scanSources, type DesignSystem } from "./lib/tailwind";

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

/** Class names that are not Tailwind utilities by design. */
const NON_UTILITY_CLASSES: readonly RegExp[] = [/^ds$/, /^nf-var-[\w-]+$/];

let system: DesignSystem;
let scanned: ReadonlySet<string>;

beforeAll(async () => {
  system = await loadSystem();
  scanned = new Set(scanSources(await compileSystem()).candidates);
});

function renderGallery(): HTMLElement {
  return render(<DevUiPage />).container;
}

function classTokens(root: HTMLElement): ReadonlySet<string> {
  const tokens = new Set<string>();
  for (const element of root.querySelectorAll("[class]")) {
    for (const token of (element.getAttribute("class") ?? "").split(/\s+/)) if (token) tokens.add(token);
  }
  return tokens;
}

describe("/dev/ui gallery", () => {
  it("has one page heading and a section per brief item", () => {
    renderGallery();
    expect(screen.getByRole("heading", { level: 1, name: GALLERY_COPY.heading })).toBeInTheDocument();
    const sections = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    for (const title of Object.values(GALLERY_COPY.sections)) expect(sections.join("|")).toContain(title);
  });

  it("shows all twenty icons and the crop currency sample", () => {
    const container = renderGallery();
    const drawn = new Set([...container.querySelectorAll("[data-icon]")].map((icon) => icon.getAttribute("data-icon")));
    for (const name of ICON_NAMES) expect(drawn).toContain(name);
    for (const crop of ["wheat", "corn", "pumpkin", "carrot"]) expect(screen.getByRole("img", { name: crop })).toBeInTheDocument();
  });

  it("lists the five ruled contrast pairs, all passing, and no failing pair", () => {
    const container = renderGallery();
    const rows = container.querySelectorAll("tr[data-pair]");
    expect(rows).toHaveLength(Object.keys(tokens.contrast).length);
    for (const row of rows) expect(row).toHaveTextContent(GALLERY_COPY.contrast.pass);
    expect(container).not.toHaveTextContent(new RegExp(`\\b${GALLERY_COPY.contrast.fail}\\b`));
  });

  it("has a class for every type step, radius and shadow token", () => {
    const theme = deriveTheme(tokens);
    expect(Object.keys(TYPE_CLASSES).sort()).toEqual(theme.typeScale.map((step) => step.name).sort());
    expect(Object.keys(RADIUS_CLASSES).sort()).toEqual(theme.radii.map((radius) => radius.name).sort());
    const shadows = [...theme.shadows.elevation, ...theme.shadows.effects].map((shadow) => shadow.name);
    expect(Object.keys(SHADOW_CLASSES).sort()).toEqual(shadows.sort());
  });

  it("pins hover, pressed and focus through props, without a pointer", () => {
    const container = renderGallery();
    for (const state of ["hover", "pressed", "focus"]) {
      expect(container.querySelectorAll(`[data-force-state="${state}"]`).length).toBeGreaterThan(0);
    }
    expect(container.querySelectorAll('button[data-state="pressed"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('button[aria-busy="true"]').length).toBeGreaterThan(0);
    expect(screen.getAllByRole("tooltip").length).toBeGreaterThan(0);
  });

  it("names every control", () => {
    renderGallery();
    for (const role of ["button", "switch", "radio", "slider", "tab", "radiogroup", "tablist"] as const) {
      const all = screen.getAllByRole(role);
      expect(screen.getAllByRole(role, { name: /\S/ })).toHaveLength(all.length);
    }
  });

  it("never repeats an element id", () => {
    const container = renderGallery();
    const ids = [...container.querySelectorAll("[id]")].map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses only classes the design system defines and Tailwind's scanner finds in source", () => {
    const tokens = [...classTokens(renderGallery())].filter((token) => !NON_UTILITY_CLASSES.some((pattern) => pattern.test(token)));
    expect(tokens.length).toBeGreaterThan(100);
    const css = system.candidatesToCss(tokens);
    const undefinedClasses = tokens.filter((_, index) => css[index] === null);
    const unscanned = tokens.filter((token) => !scanned.has(token));
    expect({ undefinedClasses, unscanned }).toEqual({ undefinedClasses: [], unscanned: [] });
  });
});
