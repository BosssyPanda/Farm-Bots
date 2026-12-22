/**
 * The pieces every plain page shares (settings, closed island, error, wrong address, narrow window): the still
 * picture of the real island, Bossy's pinned photo and the narrow-window page. Only markup and a CSS module, no
 * store, no 3D and no client code, so the error page can use it when the rest of the app is broken. Static.
 */
import type { ReactElement, ReactNode } from "react";
/* The pictures are small webp stills chosen by media query; next/image would add a runtime for no gain here. */
/* eslint-disable @next/next/no-img-element */
import { kitFontVariable } from "@/lib/ui/kitFont";
import styles from "./plain.module.css";

/** A 1 x 1 picture: below 1024 px the page shows the narrow-window page, so the big picture must not load there. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

/** The picture of one island (`narrow`: also under 1024 px, with the phone crop, for the pages a phone can reach) (Home Farm when none is named), at the right size for 1024, 1440 and 1920 px windows. */
export function Sky({ island, narrow = false }: { readonly island?: string; readonly narrow?: boolean }): ReactElement {
  const srcSet = island
    ? `/plain/${island}.webp`
    : "/plain/home-farm-1024.webp 1024w, /plain/home-farm-1440.webp 1440w, /plain/home-farm-1920.webp 1920w";
  return (
    <div className={styles.sky} aria-hidden="true">
      <picture>
        <source media="(min-width: 1024px)" srcSet={srcSet} sizes="100vw" />
        {narrow && <source srcSet="/plain/phone.webp" />}
        <img src={BLANK} alt="" width={1920} height={1080} />
      </picture>
    </div>
  );
}

/** Bossy's photo pinned beside the clipboard. */
export function BossyPhoto({ className }: { readonly className?: string }): ReactElement {
  return (
    <span className={className} aria-hidden="true">
      <span className={styles.bossy}>
        <img src="/plain/bossy.webp" alt="" width={276} height={300} loading="lazy" />
      </span>
    </span>
  );
}

/** The narrow-window page (a phone, a small tablet): the island, Bossy and the words, at any width under 1024 px. */
export function PhoneNotice({ headingId, heading, children }: { readonly headingId?: string; readonly heading: string; readonly children?: ReactNode }): ReactElement {
  return (
    <div className={`${kitFontVariable} ${styles.page} ${styles.phone}`}>
      <div className={`${styles.sky} ${styles.skyPhone}`} aria-hidden="true">
        <img src="/plain/phone.webp" alt="" width={780} height={1688} loading="lazy" />
      </div>
      <div className={`${styles.board} ${styles.phoneBoard}`}>
        <BossyPhotoSlot />
        <div className={styles.sheet}>
          <h1 id={headingId} className={styles.h1}>
            {heading}
          </h1>
          {children}
        </div>
      </div>
    </div>
  );
}

function BossyPhotoSlot(): ReactElement {
  return <BossyPhoto className={styles.phoneBossy} />;
}
