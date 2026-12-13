/** A keyboard key, e.g. <Kbd>Enter</Kbd>. Static: no motion. */
import type { ReactElement, ReactNode } from "react";
import { cx } from "@/lib/ui/cx";

export function Kbd({ children, className }: { readonly children: ReactNode; readonly className?: string }): ReactElement {
  return (
    <kbd
      className={cx(
        "inline-flex h-6 min-w-6 items-center justify-center rounded-sm border-b-2 border-bg bg-surface-3 px-1.5 font-code text-code-sm text-ink-dim",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
