/**
 * Whether this player has seen the welcome (founder answer line 167: shown once per player), kept under its
 * own key beside the stored preferences, whose fields stay as they are.
 */
export const WELCOME_KEY = "farmbots.welcome.v1";

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function welcomeSeen(storage: Pick<Storage, "getItem"> | null = browserStorage()): boolean {
  try {
    return storage?.getItem(WELCOME_KEY) === "1";
  } catch {
    return false;
  }
}

export function markWelcomeSeen(storage: Pick<Storage, "setItem"> | null = browserStorage()): void {
  try {
    storage?.setItem(WELCOME_KEY, "1");
  } catch {
    // Storage blocked: the welcome may show again on the next visit.
  }
}
