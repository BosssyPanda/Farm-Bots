/**
 * The type scale and the radius and shadow tokens. Class names are spelled out
 * in full (never built from strings) so Tailwind's scanner finds them.
 */
import type { ReactElement } from "react";
import type { ThemeShadow, TypeStep } from "@/lib/design/theme.mjs";
import { GALLERY_COPY } from "./copy";
import { SubHeading } from "./Section";

/** Every type step's utilities; tests/ui/gallery.test.tsx fails if a step is missing. */
export const TYPE_CLASSES: Readonly<Record<string, string>> = {
  "display-xl": "font-display text-display-xl",
  "display-lg": "font-display text-display-lg",
  "display-md": "font-display text-display-md",
  "display-sm": "font-display text-display-sm",
  "ui-lg": "font-ui text-ui-lg",
  "ui-md": "font-ui text-ui-md",
  "ui-sm": "font-ui text-ui-sm",
  "ui-xs": "font-ui text-ui-xs",
  "code-md": "font-code text-code-md",
  "code-sm": "font-code text-code-sm",
};

export const RADIUS_CLASSES: Readonly<Record<string, string>> = {
  sm: "rounded-sm",
  md: "rounded-md",
  lg: "rounded-lg",
  xl: "rounded-xl",
  pill: "rounded-pill",
};

export const SHADOW_CLASSES: Readonly<Record<string, string>> = {
  raised: "shadow-raised",
  panel: "shadow-panel",
  overlay: "shadow-overlay",
  bevel: "shadow-bevel",
  sunk: "shadow-sunk",
  glow: "shadow-glow",
};

function classFor(map: Readonly<Record<string, string>>, name: string): string {
  const found = map[name];
  if (!found) throw new Error(`no gallery class for token "${name}"`);
  return found;
}

function sampleFor(step: TypeStep): string {
  const { sample } = GALLERY_COPY;
  if (step.role === "display") return sample.display;
  return step.role === "code" ? sample.code : sample.ui;
}

export function TypeScale({ steps }: { readonly steps: readonly TypeStep[] }): ReactElement {
  return (
    <dl className="grid grid-cols-[12rem_1fr] items-baseline gap-x-8 gap-y-5">
      {steps.map((step) => (
        <div key={step.name} className="contents">
          <dt className="flex flex-col gap-0.5">
            <span className="font-code text-code-sm text-ink">{step.name}</span>
            <span className="font-ui text-ui-xs text-muted">
              {step.family} {step.weight ?? ""} {step.sizePx}/{step.lineHeightPx}
            </span>
          </dt>
          <dd className={`${classFor(TYPE_CLASSES, step.name)} text-ink`}>{sampleFor(step)}</dd>
        </div>
      ))}
    </dl>
  );
}

interface DepthProps {
  readonly radii: readonly { readonly name: string; readonly px: number }[];
  readonly shadows: readonly ThemeShadow[];
}

export function DepthSamples({ radii, shadows }: DepthProps): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <SubHeading>Radii</SubHeading>
      <ul className="flex flex-wrap items-end gap-6">
        {radii.map((radius) => (
          <li key={radius.name} className="flex flex-col items-center gap-2">
            <span aria-hidden="true" className={`size-16 border-2 border-accent bg-surface-3 ${classFor(RADIUS_CLASSES, radius.name)}`} />
            <span className="font-code text-code-sm text-ink-dim">
              {radius.name} {radius.px}px
            </span>
          </li>
        ))}
      </ul>
      <SubHeading>Shadows</SubHeading>
      <ul className="grid grid-cols-6 gap-6">
        {shadows.map((shadow) => (
          <li key={shadow.name} className="flex flex-col gap-2">
            <span aria-hidden="true" className={`h-16 rounded-md bg-surface-3 ${classFor(SHADOW_CLASSES, shadow.name)}`} />
            <span className="font-code text-code-sm text-ink">{shadow.name}</span>
            <span className="font-ui text-ui-xs text-muted">{shadow.use}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
