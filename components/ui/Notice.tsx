/**
 * The below-1024 px notice (founder ruling: laptops and desktops only).
 * ScreenGate swaps content for the notice with CSS alone (the `laptop`
 * breakpoint is 1024 px), so the server render is right at every width and
 * nothing flashes. Static: no motion.
 */
import type { ReactElement, ReactNode } from "react";
import { Icon } from "@/components/icons/Icon";
import { UI_COPY } from "./copy";

const ICON_PX = 32;

export function Notice({ headingLevel: Heading = "h2" }: { readonly headingLevel?: "h1" | "h2" | "h3" }): ReactElement {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-xl bg-surface-2 px-8 py-10 text-center shadow-overlay">
      <Icon name="info" size={ICON_PX} className="text-focus" />
      <Heading className="font-display text-display-md text-ink">{UI_COPY.notice.title}</Heading>
      <p className="font-ui text-ui-lg text-ink-dim">{UI_COPY.notice.body}</p>
    </div>
  );
}

/** Shows `children` from 1024 px up and the notice below. */
export function ScreenGate({ children }: { readonly children: ReactNode }): ReactElement {
  return (
    <>
      <div className="contents max-laptop:hidden">{children}</div>
      <div className="flex min-h-dvh items-center justify-center bg-bg p-6 laptop:hidden">
        <Notice headingLevel="h1" />
      </div>
    </>
  );
}
