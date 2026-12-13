/*
 * The collections album (universe brief v2 section 5.9): items seen, set pages completed and badges earned
 * with their date. Each call is idempotent and returns the same save when it changes nothing. Whether a set is
 * complete and which badge is earned is decided by the caller from the rest of the save; the set's reward item
 * goes through cosmetics.grantSetReward.
 */

import { ITEM_ID_PATTERN, MAX_ALBUM_SEEN, MAX_ALBUM_SETS, MAX_BADGES, type Result, type Save, fail, ok } from "@/lib/save/types";

const validId = (id: string): boolean => ITEM_ID_PATTERN.test(id) && id !== "__proto__";

export function markSeen(save: Save, itemId: string, now: number): Result<Save> {
  if (!validId(itemId)) {
    return fail("rejected", "That is not an album id.");
  }
  if (save.album.seen.includes(itemId)) {
    return ok(save);
  }
  if (save.album.seen.length >= MAX_ALBUM_SEEN) {
    return fail("rejected", "The album holds too many items.");
  }
  return ok({ ...save, updatedAt: now, album: { ...save.album, seen: [...save.album.seen, itemId] } });
}

export function completeSet(save: Save, pageId: string, now: number): Result<Save> {
  if (!validId(pageId)) {
    return fail("rejected", "That is not a page id.");
  }
  if (save.album.sets.includes(pageId)) {
    return ok(save);
  }
  if (save.album.sets.length >= MAX_ALBUM_SETS) {
    return fail("rejected", "The album holds too many pages.");
  }
  return ok({ ...save, updatedAt: now, album: { ...save.album, sets: [...save.album.sets, pageId] } });
}

/** Earns a badge, dated now. A badge already earned keeps its first date. */
export function earnBadge(save: Save, badgeId: string, now: number): Result<Save> {
  if (!validId(badgeId)) {
    return fail("rejected", "That is not a badge id.");
  }
  if (save.album.badges.some((badge) => badge.id === badgeId)) {
    return ok(save);
  }
  if (save.album.badges.length >= MAX_BADGES) {
    return fail("rejected", "The album holds too many badges.");
  }
  return ok({ ...save, updatedAt: now, album: { ...save.album, badges: [...save.album.badges, { id: badgeId, at: now }] } });
}
