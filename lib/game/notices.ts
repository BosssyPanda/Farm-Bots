/*
 * One-time notices and the "export your save" reminder (universe brief v2 sections 7.1 and 9, D9). The
 * old-save notice of row 66 lives in storage (NOTICE_KEY); these are the notices the save itself remembers.
 */

import { EXPORT_REMINDER_DAYS } from "@/content/economy/params";
import { ITEM_ID_PATTERN, MAX_NOTICES, type Result, type Save, fail, ok } from "@/lib/save/types";

const MS_PER_DAY = 86_400_000;

export function markNoticeShown(save: Save, noticeId: string, now: number): Result<Save> {
  if (!ITEM_ID_PATTERN.test(noticeId) || noticeId === "__proto__") {
    return fail("rejected", "That is not a notice id.");
  }
  if (save.notices.shown.includes(noticeId)) {
    return ok(save);
  }
  if (save.notices.shown.length >= MAX_NOTICES) {
    return fail("rejected", "The save holds too many notices.");
  }
  return ok({ ...save, updatedAt: now, notices: { ...save.notices, shown: [...save.notices.shown, noticeId] } });
}

export function hasSeenNotice(save: Save, noticeId: string): boolean {
  return save.notices.shown.includes(noticeId);
}

/** Schedules the next export reminder 14 days after `now` (call it after an export, or on the first open). */
export function scheduleExportReminder(save: Save, now: number): Save {
  return { ...save, updatedAt: now, notices: { ...save.notices, exportReminderAt: now + EXPORT_REMINDER_DAYS * MS_PER_DAY } };
}

export function exportReminderDue(save: Save, now: number): boolean {
  return save.notices.exportReminderAt !== null && now >= save.notices.exportReminderAt;
}
