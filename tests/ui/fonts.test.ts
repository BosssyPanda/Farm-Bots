import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { deriveTheme } from "@/lib/design/theme.mjs";
import tokens from "@/lib/design/tokens.json";
import { codeFontFamily, fontVariables } from "@/lib/ui/fonts";

/**
 * M2.4 step 3, then 2026-12-13: every font ships with the app (lib/ui/font-files/) and loads through
 * next/font/local, served from our own origin, so neither the browser nor a build ever fetches a font. next/font
 * cannot run under Vitest, so the loader is replaced by a recorder; it reads each call back into the shape the
 * Google loaders took (family, subsets, weights, variable, display), and the test checks the options
 * lib/ui/fonts.ts passes.
 */
interface LocalFace {
  readonly path: string;
  readonly weight: string;
  readonly style: string;
}

interface LocalOptions {
  readonly src: readonly LocalFace[];
  readonly variable?: string;
  readonly display?: string;
  readonly adjustFontFallback?: string | false;
  readonly declarations?: readonly { readonly prop: string; readonly value: string }[];
}

interface LoaderCall {
  readonly family: string;
  readonly options: {
    readonly subsets?: readonly string[];
    readonly weight?: string | readonly string[];
    readonly variable?: string;
    readonly display?: string;
  };
  readonly local: LocalOptions;
}

const calls = vi.hoisted((): LoaderCall[] => []);

vi.mock("next/font/local", () => {
  const families: Readonly<Record<string, string>> = {
    "fraunces-latin.woff2": "Fraunces",
    "instrument-sans-latin.woff2": "Instrument Sans",
    "jetbrains-mono-latin.woff2": "JetBrains Mono",
    "pixelify-sans-latin.woff2": "Pixelify Sans",
  };
  return {
    default: (local: LocalOptions) => {
      const files = [...new Set(local.src.map((face) => face.path.split("/").pop() ?? ""))];
      if (files.length !== 1) throw new Error(`one file per family, got ${files.join(", ")}`);
      const file = files[0] ?? "";
      const family = families[file] ?? file;
      calls.push({
        family,
        options: { subsets: file.endsWith("-latin.woff2") ? ["latin"] : [], weight: local.src.map((face) => face.weight), variable: local.variable, display: local.display },
        local,
      });
      const slug = family.replace(/\s+/g, "-");
      return { className: `font-class-${slug}`, variable: `font-variable-${slug}`, style: { fontFamily: family } };
    },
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

  it("never asks a font CDN for anything, at runtime or at build time", () => {
    for (const name of ["fonts.ts", "kitFont.ts"]) {
      const source = readFileSync(path.resolve(__dirname, "..", "..", "lib", "ui", name), "utf8");
      expect(source).not.toMatch(/https?:\/\//);
      expect(source).not.toMatch(/from "next\/font\/google"/);
      expect(source).toMatch(/from "next\/font\/local"/);
    }
  });

  it("ships every face's file with the app: a WOFF2 file per family, normal style, the family's own name, Fraunces's fallback a serif", () => {
    for (const call of calls) {
      for (const face of call.local.src) {
        const file = readFileSync(path.resolve(__dirname, "..", "..", "lib", "ui", face.path));
        expect(file.subarray(0, 4).toString("latin1")).toBe("wOF2");
        expect(face.style).toBe("normal");
      }
      expect(call.local.adjustFontFallback).toBe(call.family === "Fraunces" ? "Times New Roman" : "Arial");
      expect(call.local.declarations, `${call.family} keeps the family name next/font/google gave it`).toEqual([{ prop: "font-family", value: call.family }]);
    }
  });
});
