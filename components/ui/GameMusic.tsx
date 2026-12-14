"use client";

/**
 * Plays the game music on every remake screen (founder request 2026-12-14, answer line 159): from the
 * player's first click or key, through moves between screens (this sits in the root layout, which
 * stays mounted), at the Settings music volume, silent while muted. Not on the v1 page at /classic,
 * which has its own player, or on the /dev tools.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { getGameMusic } from "@/lib/audio/gameMusic";
import { loadMusicPref, selectMusicOn, useMusicStore } from "@/lib/stores/music";
import { useSettingsStore } from "@/lib/stores/settings";

export function isMusicRoute(pathname: string | null): boolean {
  if (pathname === null) return false;
  const under = (root: string): boolean => pathname === root || pathname.startsWith(`${root}/`);
  return !under("/classic") && !under("/dev");
}

export default function GameMusic(): null {
  const pathname = usePathname();
  const on = useMusicStore(selectMusicOn);
  const volume = useSettingsStore((state) => state.volumes.music);
  const muted = useSettingsStore((state) => state.muted);
  const wanted = on && isMusicRoute(pathname);
  const wantedRef = useRef(wanted);
  const interacted = useRef(false);

  useEffect(() => {
    loadMusicPref();
  }, []);

  useEffect(() => {
    getGameMusic().setVolume(muted ? 0 : volume);
  }, [muted, volume]);

  useEffect(() => {
    wantedRef.current = wanted;
    if (!wanted) getGameMusic().stop();
    else if (interacted.current) getGameMusic().start();
  }, [wanted]);

  useEffect(() => {
    const onGesture = (): void => {
      interacted.current = true;
      if (wantedRef.current) getGameMusic().start();
    };
    window.addEventListener("pointerdown", onGesture, true);
    window.addEventListener("keydown", onGesture, true);
    return () => {
      window.removeEventListener("pointerdown", onGesture, true);
      window.removeEventListener("keydown", onGesture, true);
    };
  }, []);

  return null;
}
