// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WCAG_AA_TEXT, contrastRatio } from "@/lib/design/contrast";
import { KIT_CODE_COLORS, KIT_THEME_NAME, kitThemeData } from "@/lib/editor/kitTheme";
import { KIT_TOKEN_SCOPES } from "@/lib/editor/kitJava";

/** The kit's stylesheet, where the static code view takes its colours (kit.css, look-samples commit 6362a5d). */
const KIT_CSS = readFileSync(path.join(process.cwd(), "components/screens/kit/kit.module.css"), "utf8");

/** The colour of the last `.<name> { color: #... }` rule: kit.css's layer comes after ui.css's, so it wins. */
function kitColor(className: string): string {
  const pattern = new RegExp(`^\\.${className} \\{ color: (#[0-9A-F]{6}); `, "gm");
  const found = [...KIT_CSS.matchAll(pattern)].map((match) => match[1]);
  const last = found[found.length - 1];
  if (last === undefined) throw new Error(`kit.module.css has no .${className} colour rule`);
  return last;
}

function ruleFor(token: string): { readonly foreground?: string; readonly fontStyle?: string } {
  const rule = kitThemeData.rules.find((candidate) => candidate.token === token);
  if (rule === undefined) throw new Error(`the kit theme has no rule for "${token}"`);
  return rule;
}

describe("the kit editor theme", () => {
  it("uses kit.css's exact hex values", () => {
    expect(KIT_CODE_COLORS).toMatchObject({
      paper: "#FAF4E6",
      ink: "#2B1D14",
      lineNumber: "#7A6C5D",
      keyword: "#B4401F",
      type: "#7A5200",
      method: "#1F6E54",
      number: "#7B2F7A",
      comment: "#6F6253",
    });
  });

  it("matches the static code view colour for colour, so the swap changes nothing", () => {
    expect(KIT_CODE_COLORS.ink).toBe(kitColor("code"));
    expect(KIT_CODE_COLORS.lineNumber).toBe(kitColor("no"));
    expect(KIT_CODE_COLORS.keyword).toBe(kitColor("k"));
    expect(KIT_CODE_COLORS.type).toBe(kitColor("t"));
    expect(KIT_CODE_COLORS.method).toBe(kitColor("m"));
    expect(KIT_CODE_COLORS.number).toBe(kitColor("n"));
    expect(KIT_CODE_COLORS.comment).toBe(kitColor("c"));
  });

  it("colours each token scope, comments in italic (ui.css .c), everything else in ink", () => {
    const hex = (color: string): string => color.slice(1);
    expect(ruleFor("")).toMatchObject({ foreground: hex(KIT_CODE_COLORS.ink) });
    expect(ruleFor(KIT_TOKEN_SCOPES.k)).toMatchObject({ foreground: hex(KIT_CODE_COLORS.keyword) });
    expect(ruleFor(KIT_TOKEN_SCOPES.t)).toMatchObject({ foreground: hex(KIT_CODE_COLORS.type) });
    expect(ruleFor(KIT_TOKEN_SCOPES.m)).toMatchObject({ foreground: hex(KIT_CODE_COLORS.method) });
    expect(ruleFor(KIT_TOKEN_SCOPES.n)).toMatchObject({ foreground: hex(KIT_CODE_COLORS.number) });
    expect(ruleFor(KIT_TOKEN_SCOPES.c)).toMatchObject({ foreground: hex(KIT_CODE_COLORS.comment), fontStyle: "italic" });
  });

  it("starts from nothing: no colours inherited from Monaco's own themes", () => {
    expect(kitThemeData.inherit).toBe(false);
    expect(KIT_THEME_NAME).toBe("farmbots-kit");
  });

  it("lets the clipboard's ruled paper show through, with ink letters and caret", () => {
    expect(kitThemeData.colors["editor.background"]).toBe("#FAF4E600");
    expect(kitThemeData.colors["editorGutter.background"]).toBe("#FAF4E600");
    expect(kitThemeData.colors["editor.foreground"]).toBe(KIT_CODE_COLORS.ink);
    expect(kitThemeData.colors["editorCursor.foreground"]).toBe(KIT_CODE_COLORS.ink);
    expect(kitThemeData.colors["editorLineNumber.foreground"]).toBe(KIT_CODE_COLORS.lineNumber);
  });

  it("lights no line: the current line and its number look like every other (no moving highlight)", () => {
    expect(kitThemeData.colors["editorLineNumber.activeForeground"]).toBe(KIT_CODE_COLORS.lineNumber);
    expect(kitThemeData.colors["editor.lineHighlightBackground"]).toBe("#00000000");
    expect(kitThemeData.colors["editor.lineHighlightBorder"]).toBe("#00000000");
  });

  it("casts no soft shadows: scroll and widget shadows are transparent, widgets get an ink edge", () => {
    expect(kitThemeData.colors["scrollbar.shadow"]).toBe("#00000000");
    expect(kitThemeData.colors["widget.shadow"]).toBe("#00000000");
    expect(kitThemeData.colors["editorWidget.border"]).toBe(KIT_CODE_COLORS.ink);
  });

  it("keeps every coloured token at 4.5:1 or better on the paper", () => {
    for (const color of [KIT_CODE_COLORS.ink, KIT_CODE_COLORS.lineNumber, KIT_CODE_COLORS.keyword, KIT_CODE_COLORS.type,
      KIT_CODE_COLORS.method, KIT_CODE_COLORS.number, KIT_CODE_COLORS.comment]) {
      expect(contrastRatio(color, KIT_CODE_COLORS.paper), color).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
    }
  });
});
