import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { deriveTheme } from "@/lib/design/theme.mjs";
import tokens from "@/lib/design/tokens.json";
import { codeFontFamily, fontVariables } from "@/lib/ui/fonts";

/**
 * M2.4 step 3: fonts come from next/font/google (downloaded at build time, served
 * from our own origin). next/font cannot run under Vitest, so the loaders are
 * replaced by recorders and the test checks the options lib/ui/fonts.ts passes.
 */

interface LoaderCall {
  readonly family: string;
  readonly options: {
    readonly subsets?: readonly string[];
    readonly weight?: string | readonly string[];
    readonly variable?: string;
    readonly display?: string;
  };
}

const calls = vi.hoisted((): LoaderCall[] => []);

vi.mock("next/font/google", () => {
  const loader = (family: string) => (options: LoaderCall["options"]) => {
    calls.push({ family, options });
    const slug = family.replace(/\s+/g, "-");
    return { className: `font-class-${slug}`, variable: `font-variable-${slug}`, style: { fontFamily: family } };
  };
  return {
    Fraunces: loader("Fraunces"),
    Instrument_Sans: loader("Instrument Sans"),
    JetBrains_Mono: loader("JetBrains Mono"),
    Pixelify_Sans: loader("Pixelify Sans"),
  };
});

function callFor(family: string): LoaderCall {
  const call = calls.find((candidate) => candidate.family === family);
  if (!call) throw new Error(`lib/ui/fonts.ts does not load ${family}`);
  return call;
}

describe("lib/ui/fonts.ts", () => {
  it("loads each family once", () => {
    expect(calls.map((call) => call.family).sort()).toEqual(["Fraunces", "Instrument Sans", "JetBrains Mono", "Pixelify Sans"]);
  });

  it("loads exactly the design-system weights from tokens.json, latin only, with swap", () => {
    for (const role of ["display", "ui", "code"] as const) {
      const spec = tokens.type[role];
      const { options } = callFor(spec.family);
      const weights = [options.weight ?? []].flat().map(Number);
      for (const weight of spec.weights) expect(weights).toContain(weight);
      expect(options.subsets).toEqual(["latin"]);
      expect(options.display).toBe("swap");
    }
    expect(callFor("Fraunces").options.weight).toEqual(["600"]);
    expect(callFor("Instrument Sans").options.weight).toEqual(["400", "600"]);
  });

  it("sets the CSS variables the generated theme's font stacks start with", () => {
    for (const font of deriveTheme(tokens).fonts) {
      expect(callFor(font.family).options.variable).toBe(font.variable);
    }
  });

  it("keeps v1's Pixelify Sans and JetBrains Mono options exactly as app/layout.tsx had them", () => {
    expect(callFor("Pixelify Sans").options).toEqual({
      subsets: ["latin"],
      weight: ["400", "500", "600", "700"],
      variable: "--font-display",
      display: "swap",
    });
    expect(callFor("JetBrains Mono").options).toEqual({
      subsets: ["latin"],
      weight: ["400", "500", "700"],
      variable: "--font-mono",
      display: "swap",
    });
  });

  it("exports one class string that sets all four variables", () => {
    expect(fontVariables.split(" ").sort()).toEqual([
      "font-variable-Fraunces",
      "font-variable-Instrument-Sans",
      "font-variable-JetBrains-Mono",
      "font-variable-Pixelify-Sans",
    ]);
  });

  it("names the code font by the family next/font generated for --font-mono, for the clipboard editor", () => {
    expect(codeFontFamily).toBe("JetBrains Mono");
  });

  it("never asks a font CDN for anything at runtime", () => {
    const source = readFileSync(path.resolve(__dirname, "..", "..", "lib", "ui", "fonts.ts"), "utf8");
    expect(source).not.toMatch(/https?:\/\//);
    expect(source).toMatch(/from "next\/font\/google"/);
  });
});
