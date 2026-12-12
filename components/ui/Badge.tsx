/**
 * A small status label. Tones map to the palette semantically: ok and err use
 * derived tints so their text keeps AA contrast; `fixture` is the dashed
 * FIXTURE RUN label every fixture-driven surface must show (brief-common rule 7).
 * Static: no motion, so no reduced-motion variant is needed.
 */
import type { ReactElement, ReactNode } from "react";
import { Icon } from "@/components/icons/Icon";
import type { IconName } from "@/components/icons/paths";
import { cx } from "@/lib/ui/cx";
import { UI_COPY } from "./copy";

export const BADGE_TONES = ["neutral", "accent", "ok", "err", "fixture"] as const;
export type BadgeTone = (typeof BADGE_TONES)[number];

const TONES: Readonly<Record<BadgeTone, string>> = {
  neutral: "bg-surface-3 text-ink-dim",
  accent: "bg-accent text-accent-ink",
  ok: "bg-ok-tint text-ok-text",
  err: "bg-err-tint text-err-text",
  fixture: "border border-dashed border-focus bg-focus-tint text-focus",
};

const BASE =
  "inline-flex h-6 shrink-0 items-center gap-1 rounded-sm px-2 font-ui text-ui-xs font-semibold " +
  "tracking-[0.06em] whitespace-nowrap";
const ICON_PX = 14;

export interface BadgeProps {
  readonly tone?: BadgeTone;
  readonly icon?: IconName;
  readonly children: ReactNode;
  readonly className?: string;
  /** Upper-case letters (the default); false keeps the text as written, for longer labels. */
  readonly caps?: boolean;
}

export function Badge({ tone = "neutral", icon, children, className, caps = true }: BadgeProps): ReactElement {
  return (
    <span data-tone={tone} className={cx(BASE, caps && "uppercase", TONES[tone], className)}>
      {icon && <Icon name={icon} size={ICON_PX} />}
      {children}
    </span>
  );
}

/** The required label on any UI that a fixture drives instead of a real run. */
export function FixtureBadge({ className }: { readonly className?: string }): ReactElement {
  return (
    <Badge tone="fixture" icon="warning" className={className}>
      {UI_COPY.fixtureRun}
    </Badge>
  );
}
