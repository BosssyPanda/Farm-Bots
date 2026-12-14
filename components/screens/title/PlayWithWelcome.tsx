"use client";

/**
 * The title's Play link. On a player's first Play it opens the welcome (founder answers lines 166 to 168): three
 * screens, Next, Next, Start, with a small Skip on each; Start or Skip remembers it and goes on to the Play target
 * (Home Farm, which opens on the first lesson step). Every later Play goes straight to the target.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactElement } from "react";
import { PressableLink } from "@/components/ui/PressableLink";
import { markWelcomeSeen, welcomeSeen } from "@/lib/ui/welcome";
import styles from "./welcome.module.css";
import { WELCOME_COPY } from "./welcomeCopy";

interface PlayWithWelcomeProps {
  readonly href: string;
  readonly label: string;
}

export function PlayWithWelcome({ href, label }: PlayWithWelcomeProps): ReactElement {
  const [open, setOpen] = useState(false);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>): void => {
    if (welcomeSeen()) return;
    event.preventDefault();
    setOpen(true);
  };

  return (
    <>
      <PressableLink href={href} variant="primary" size="lg" onClick={handleClick}>
        {label}
      </PressableLink>
      {open && <Welcome href={href} />}
    </>
  );
}

/** Mounted only after a click, so the title renders without a router (tests) and the router is read here. */
function Welcome({ href }: { readonly href: string }): ReactElement {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const primary = useRef<HTMLButtonElement>(null);
  const last = index === WELCOME_COPY.screens.length - 1;

  useEffect(() => {
    primary.current?.focus();
  }, [index]);

  const onDone = useCallback((): void => {
    markWelcomeSeen();
    router.push(href);
  }, [router, href]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={WELCOME_COPY.label}>
      <div className={styles.sign}>
        <div className={styles.paper}>
          <p className={styles.text} aria-live="polite">
            {WELCOME_COPY.screens[index]}
          </p>
        </div>
        <div className={styles.dots} aria-hidden="true">
          {WELCOME_COPY.screens.map((screen, n) => (
            <span key={screen} className={styles.dot} data-on={n === index} />
          ))}
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.skip} onClick={onDone}>
            {WELCOME_COPY.skip}
          </button>
          <button ref={primary} type="button" className={styles.next} onClick={() => (last ? onDone() : setIndex(index + 1))}>
            {last ? WELCOME_COPY.start : WELCOME_COPY.next}
          </button>
        </div>
      </div>
    </div>
  );
}
