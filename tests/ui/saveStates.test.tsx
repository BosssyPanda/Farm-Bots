import { act, fireEvent, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SAVE_COPY, saveActionMessage } from "@/components/screens/save/copy";
import { SaveNotices } from "@/components/screens/save/SaveNotices";
import { resetSession, selectSuggestedNext, useSessionStore } from "@/lib/stores/session";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { createFixtureKit } from "@/lib/ui/run/kit";
import type { SaveError, SaveSnapshot } from "@/lib/ui/runTypes";
import { kitErrors, useKitSnapshot } from "@/lib/ui/saveHooks";
import { saveActionStatus, saveGate, saveNotices } from "@/lib/ui/saveStatus";
import { FixtureKitWrapper, renderWithKit as render } from "./lib/fixtureKitProvider";
import { resetTestKit, setTestKit } from "./lib/kitMock";
import { fakeSaveStore, freshSave, kitWithStore, snapshotOf, withConcept, type FakeSaveStore } from "./lib/runFixtures";

vi.mock("@/lib/audio/bus", () => ({ getAudioBus: () => ({ playSfx: () => undefined, unlock: async () => "running" }) }));
vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));

const BAD_CHECKSUM: SaveError = { code: "bad-checksum", message: "the checksum does not match the save" };
const BACKUP_KEY = "farmbots.save.v2.unreadable";
const STORAGE_FAILED: SaveError = { code: "storage-failed", message: "the browser refused the write" };

function storeOf(snapshot: SaveSnapshot): FakeSaveStore {
  const store = fakeSaveStore(snapshot);
  setTestKit(kitWithStore(store));
  return store;
}

const suggested = (): string | null => selectSuggestedNext(useSessionStore.getState());

afterEach(() => {
  resetTestKit();
  resetSession();
});

describe("the save store's states, as pure data (README: what the screens must do)", () => {
  it("lists the states the screens must show, the heaviest first, and none for a healthy save", () => {
    expect(saveNotices(snapshotOf(freshSave()))).toEqual([]);
    const all = snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: null }, conflict: true, writeFailed: true, oldSaveNotice: true });
    expect(saveNotices(all).map((notice) => notice.kind)).toEqual(["corrupt", "conflict", "write-failed", "old-save"]);
  });

  it("gates play: reading until the save is read, blocked while it would not load, else ready", () => {
    const save = freshSave();
    expect(saveGate(null)).toEqual({ kind: "reading" });
    expect(saveGate(snapshotOf(save))).toEqual({ kind: "ready", save });
    expect(saveGate(snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: BACKUP_KEY } }))).toEqual({
      kind: "blocked",
      error: BAD_CHECKSUM,
      backupKey: BACKUP_KEY,
    });
    expect(saveGate(snapshotOf(null))).toEqual({ kind: "blocked", error: null, backupKey: null });
  });

  it("names a typed status for every update() answer, each refusal with its own DRAFT words", () => {
    expect(saveActionStatus({ ok: true, changed: false })).toEqual({ kind: "saved", changed: false });
    const refusals = (["no-save", "storage-conflict", "action-failed"] as const).map((reason) => saveActionStatus({ ok: false, reason }));
    expect(refusals).toEqual([
      { kind: "refused", reason: "no-save" },
      { kind: "refused", reason: "storage-conflict" },
      { kind: "refused", reason: "action-failed" },
    ]);
    const rejected = saveActionStatus({ ok: false, reason: "rejected", error: BAD_CHECKSUM });
    expect(rejected).toEqual({ kind: "rejected", error: BAD_CHECKSUM });
    const messages = [...refusals, rejected].map(saveActionMessage);
    expect(messages.every((message) => typeof message === "string" && message.length > 0)).toBe(true);
    expect(new Set(messages).size).toBe(messages.length);
    expect(saveActionMessage({ kind: "saved", changed: true })).toBeNull();
  });
});

describe("SaveNotices: the save's part of the top bar", () => {
  it("shows nothing while the save is healthy", () => {
    storeOf(snapshotOf(freshSave()));
    const { container } = render(<SaveNotices />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the old-save notice until the player dismisses it", () => {
    const store = storeOf(snapshotOf(freshSave(), { oldSaveNotice: true }));
    render(<SaveNotices />);
    expect(screen.getByRole("status")).toHaveTextContent(SAVE_COPY.oldSave);
    fireEvent.click(screen.getByRole("button", { name: SAVE_COPY.dismiss }));
    expect(store.dismissOldSaveNotice).toHaveBeenCalledOnce();
    expect(screen.queryByText(SAVE_COPY.oldSave)).toBeNull();
  });

  it("blocks play while the save would not load and offers a fresh start, the unreadable copy kept", () => {
    const store = storeOf(snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: BACKUP_KEY } }));
    store.replaceWithFresh.mockImplementation(() => {
      store.set(snapshotOf(freshSave()));
      return { ok: true };
    });
    render(<SaveNotices />);
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(SAVE_COPY.corrupt);
    expect(alert).toHaveTextContent(SAVE_COPY.backupKept);
    expect(alert).toHaveTextContent(SAVE_COPY.reason(BAD_CHECKSUM.message));
    fireEvent.click(screen.getByRole("button", { name: SAVE_COPY.startOver }));
    expect(store.replaceWithFresh).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says when the unreadable copy could not be kept, and reports a start over the store refused", () => {
    const store = storeOf(snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: null } }));
    store.replaceWithFresh.mockReturnValue({ ok: false, error: STORAGE_FAILED });
    render(<SaveNotices />);
    expect(screen.getByRole("alert")).toHaveTextContent(SAVE_COPY.backupLost);
    fireEvent.click(screen.getByRole("button", { name: SAVE_COPY.startOver }));
    expect(screen.getByRole("alert")).toHaveTextContent(SAVE_COPY.startOverFailed(STORAGE_FAILED.message));
  });

  it("asks the player to reload on a conflict, and writes nothing", () => {
    const store = storeOf(snapshotOf(freshSave(), { conflict: true }));
    const reload = vi.fn();
    render(<SaveNotices reload={reload} />);
    expect(screen.getByRole("alert")).toHaveTextContent(SAVE_COPY.conflict);
    fireEvent.click(screen.getByRole("button", { name: SAVE_COPY.reload }));
    expect(reload).toHaveBeenCalledOnce();
    expect(store.update).not.toHaveBeenCalled();
  });

  it("warns while storage refuses to save", () => {
    storeOf(snapshotOf(freshSave(), { writeFailed: true }));
    render(<SaveNotices />);
    expect(screen.getByRole("alert")).toHaveTextContent(SAVE_COPY.writeFailed);
  });

  it("lets another tab's write in: a storage event makes the store adopt it, until the screen goes", () => {
    const store = storeOf(snapshotOf(freshSave()));
    const { unmount } = render(<SaveNotices />);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "farmbots.save.v2" }));
    });
    expect(store.refresh).toHaveBeenCalledOnce();
    unmount();
    window.dispatchEvent(new StorageEvent("storage", { key: "farmbots.save.v2" }));
    expect(store.refresh).toHaveBeenCalledOnce();
  });

  it("copies the save's suggested island to the session store for [world]'s stage, following the save", () => {
    const store = storeOf(snapshotOf(freshSave()));
    render(<SaveNotices />);
    expect(suggested()).toBe("home-farm");
    const homeMastered = islandConceptCodes("home-farm").reduce((save, code) => withConcept(save, code, { mastered: true }), freshSave());
    act(() => store.set(snapshotOf(homeMastered)));
    expect(suggested()).toBe("market-town");
    act(() => store.set(snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: null } })));
    expect(suggested()).toBeNull();
  });
});

describe("the kit's own state: the FIXTURE outcome for dev controls, the errors for the results card", () => {
  it("useKitSnapshot follows the page's kit: a FIXTURE outcome picked with setOutcome shows in the next snapshot", () => {
    const kit = createFixtureKit({ delayMs: 0 });
    setTestKit(kit);
    const { result } = renderHook(() => useKitSnapshot(), { wrapper: FixtureKitWrapper });
    expect(result.current).toBe(kit.getSnapshot());
    expect(kit.getSnapshot().outcome).toBe("pass");
    act(() => kit.setOutcome("memory-limit"));
    expect(result.current).toBe(kit.getSnapshot());
    expect(kit.getSnapshot().outcome).toBe("memory-limit");
    expect(() => kit.setOutcome("crash" as never)).toThrow(RangeError);
  });

  it("lists the errors the kit caught, oldest first, and none before the kit exists", () => {
    const kit = createFixtureKit({ delayMs: 0 });
    expect(kitErrors(null)).toEqual([]);
    expect(kitErrors(kit.getSnapshot())).toEqual([]);
    kit.subscribe(() => {
      throw new Error("a listener broke");
    });
    kit.setOutcome("fail");
    expect(kitErrors(kit.getSnapshot())).toEqual([expect.objectContaining({ source: "kit-listener", message: "a listener broke" })]);
  });
});
