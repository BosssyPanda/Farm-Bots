"use client";
/**
 * A titled surface: a named region (section + aria-labelledby) on one of the
 * three warm surface levels, with the panel elevation. Static: no motion.
 */
import { useId, type ReactElement, type ReactNode } from "react";
import { cx } from "@/lib/ui/cx";

export type PanelLevel = "surface" | "surface-2" | "surface-3";

const LEVELS: Readonly<Record<PanelLevel, string>> = {
  surface: "bg-surface",
  "surface-2": "bg-surface-2",
  "surface-3": "bg-surface-3",
};

export interface PanelProps {
  readonly title: string;
  readonly headingLevel?: "h2" | "h3" | "h4";
  readonly level?: PanelLevel;
  /** Controls placed at the right of the title row. */
  readonly actions?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}

export function Panel(props: PanelProps): ReactElement {
  const { title, headingLevel: Heading = "h2", level = "surface-2", actions, children, className } = props;
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cx("rounded-lg text-ink shadow-panel", LEVELS[level], className)}>
      <header className="flex min-h-12 items-center justify-between gap-3 px-5 pt-4 pb-2">
        <Heading id={titleId} className="font-display text-display-sm text-ink">
          {title}
        </Heading>
        {actions}
      </header>
      <div className="px-5 pb-5">{children}</div>
    </section>
  );
}
