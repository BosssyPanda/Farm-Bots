"use client";
/**
 * The shop (owner pick "Catalogue", 2026-12-23): a page of its own beside the living island, like Settings. Left: Bossy on a round
 * wooden base, dressed in what the player points at. Right: the clipboard with 2 tabs (Skins, Decorations), 6 cards a page, and one
 * button that says exactly what happens. The save is the only truth (lib/game/shop.ts): a press that cannot buy changes nothing,
 * and a second press within the same moment never buys twice. Everything works from the keyboard: Tab to a card, arrows move
 * between cards, Page Up and Page Down turn the page.
 *
 * The pictures are plain blocks in the good's colour until the model builder's catalogue stills (components/world/blocky/shared
 * modelShot) are there; Bossy's body here is the same stand-in.
 */
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { DECORATIONS, SKINS, decorationById, skinById, type Decoration, type Skin } from "@/content/economy/shop";
import { getIsland } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { buyGood, coinsShort, freeSlots, islandOpen, ownsSkin, putOnFarm, takeAway, turnPlaced, unplacedCopies, wear, wornSkin, type GoodKind } from "@/lib/game/shop";
import type { Result, Save } from "@/lib/save/types";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import plain from "@/components/screens/plain/plain.module.css";
import { SHOP_COPY } from "./copy";
import styles from "./shop.module.css";

const PAGE_SIZE = 6;
/** A second press this soon after a buy is the same press (a double click). */
const SAME_PRESS_MS = 700;

type Good = { readonly kind: "skin"; readonly item: Skin } | { readonly kind: "decoration"; readonly item: Decoration };

function goodsOf(kind: GoodKind): readonly Good[] {
  return kind === "skin" ? SKINS.map((item): Good => ({ kind: "skin", item })) : DECORATIONS.map((item): Good => ({ kind: "decoration", item }));
}

function islandName(id: string): string {
  return getIsland(id as IslandId).name;
}

function hexOf(good: Good): string {
  return good.kind === "skin" ? good.item.hex : "#C9A66B";
}

function BossyFigure({ hex, hopKey, children }: { readonly hex: string; readonly hopKey: number; readonly children?: React.ReactNode }): ReactElement {
  return (
    <div className={styles.figure} data-kit-part="shopBossy">
      <div className={styles.base} />
      <div key={hopKey} className={`${styles.bossy} ${hopKey > 0 ? styles.hop : ""}`}>
        <div className={styles.head} aria-hidden="true">
          <span className={styles.eye} />
          <span className={styles.eye} />
        </div>
        <div className={styles.body} style={{ background: hex }} aria-hidden="true" />
      </div>
      {children}
    </div>
  );
}

export function ShopScreen(): ReactElement {
  const getKit = useRunKitGetter();
  const progress = useSaveProgress();
  const [kind, setKind] = useState<GoodKind>("skin");
  const [page, setPage] = useState(0);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [placing, setPlacing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [hopKey, setHopKey] = useState(0);
  const [flyKey, setFlyKey] = useState(0);
  const lastBuy = useRef<{ readonly id: string; readonly at: number } | null>(null);
  const grid = useRef<HTMLUListElement>(null);

  const save: Save | null = progress === null ? null : progress.save;
  const goods = useMemo(() => goodsOf(kind), [kind]);
  const pages = Math.ceil(goods.length / PAGE_SIZE);
  const shown = goods.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const picked = goods.find((good) => good.item.id === pickedId) ?? shown[0] ?? null;

  /** Applies a save rule through the store; the rule's result says whether it worked. */
  const apply = useCallback(
    (rule: (current: Save, now: number) => Result<Save>): boolean => {
      let worked = false;
      getKit().saveStore.update((current) => {
        const result = rule(current, Date.now());
        worked = result.ok;
        return result.ok ? result.value : current;
      });
      return worked;
    },
    [getKit],
  );

  const choose = useCallback((good: Good): void => {
    setPickedId(good.item.id);
    setMessage("");
  }, []);

  const turnTo = useCallback(
    (next: number): void => {
      const to = Math.min(pages - 1, Math.max(0, next));
      setPage(to);
      const first = goods[to * PAGE_SIZE];
      if (first !== undefined) setPickedId(first.item.id);
    },
    [goods, pages],
  );

  const onGridKey = (event: KeyboardEvent<HTMLUListElement>): void => {
    if (event.key === "PageDown") {
      event.preventDefault();
      turnTo(page + 1);
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      turnTo(page - 1);
      return;
    }
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (step === 0 || picked === null) return;
    event.preventDefault();
    const index = shown.findIndex((good) => good.item.id === picked.item.id);
    const next = shown[index + step];
    if (next === undefined) return;
    choose(next);
    grid.current?.querySelectorAll<HTMLButtonElement>("button")[index + step]?.focus();
  };

  const selectTab = (tab: GoodKind): void => {
    // Leaving a tab puts the page and the pick back at the start of the other one.
    setKind(tab);
    setPage(0);
    setPickedId(null);
    setPlacing(null);
    setMessage("");
  };


  if (save === null) {
    return (
      <div className={styles.shop}>
        <p role="status" className={plain.note}>
          {SHOP_COPY.noSave}
        </p>
      </div>
    );
  }

  const worn = wornSkin(save);
  const dressed: Skin | undefined = picked !== null && picked.kind === "skin" && islandOpen(save, picked.item.island) ? picked.item : skinById(worn);
  const trying = picked !== null && picked.kind === "skin" && islandOpen(save, picked.item.island) ? picked.item.name : skinById(worn)?.name ?? "";

  const buy = (good: Good): void => {
    const now = Date.now();
    const last = lastBuy.current;
    if (last !== null && last.id === good.item.id && now - last.at < SAME_PRESS_MS) return;
    lastBuy.current = { id: good.item.id, at: now };
    if (!apply((current, at) => buyGood(current, good.kind, good.item.id, at))) return;
    setFlyKey((key) => key + 1);
    setMessage(SHOP_COPY.bought(good.item.name));
    if (good.kind === "skin") setHopKey((key) => key + 1);
    else setPlacing(good.item.id);
  };

  const onWear = (id: string): void => {
    if (apply((current, at) => wear(current, id, at))) setHopKey((key) => key + 1);
  };

  /** What the one button says and does for a good; it only describes, the press is `perform`. */
  const action = (good: Good): { readonly label: string; readonly disabled: boolean; readonly does: "buy" | "wear" | "place" | "none"; readonly note: string } => {
    const open = islandOpen(save, good.item.island);
    if (!open) return { label: SHOP_COPY.closedButton(islandName(good.item.island)), disabled: true, does: "none", note: "" };
    if (good.kind === "skin") {
      if (ownsSkin(save, good.item.id)) {
        const wearing = worn === good.item.id;
        return { label: wearing ? SHOP_COPY.wearing : SHOP_COPY.wear, disabled: wearing, does: "wear", note: "" };
      }
    } else if (unplacedCopies(save, good.item.id) > 0) {
      return { label: SHOP_COPY.putOnFarm, disabled: false, does: "place", note: SHOP_COPY.yourThings(unplacedCopies(save, good.item.id)) };
    }
    const short = coinsShort(save, good.item.price);
    return { label: SHOP_COPY.buy(good.item.name, good.item.price), disabled: short > 0, does: "buy", note: short > 0 ? SHOP_COPY.tooDear(short) : "" };
  };
  const perform = (good: Good, does: "buy" | "wear" | "place" | "none"): void => {
    if (does === "buy") buy(good);
    else if (does === "wear") onWear(good.item.id);
    else if (does === "place") setPlacing(good.item.id);
  };

  const placingDeco = placing === null ? null : decorationById(placing);
  const standing = save.cosmetics.placed;

  return (
    <div className={styles.shop}>
      <section className={styles.stand} aria-label={SHOP_COPY.heading}>
        <p className={styles.trying} aria-live="polite" data-kit-part="tryingOn">
          {picked !== null && picked.kind === "decoration" ? SHOP_COPY.pointing(picked.item.name) : SHOP_COPY.tryingOn(trying)}
        </p>
        {picked !== null && picked.kind === "decoration" && <div className={styles.decoView} style={{ background: hexOf(picked) }} aria-hidden="true" />}
        <BossyFigure hex={dressed === undefined ? "#E0653C" : dressed.hex} hopKey={hopKey} />
      </section>
      <div className={styles.clip}>
        <div className={styles.paper}>
          <div className={styles.head2}>
            <h1 className={styles.h1}>{SHOP_COPY.heading}</h1>
            <p className={styles.coins} data-kit-part="shopCoins">
              {SHOP_COPY.coinsLabel(save.coins.count)}
              {flyKey > 0 && <span key={flyKey} className={styles.coin} aria-hidden="true" />}
            </p>
          </div>
          <div className={styles.tabs} role="group" aria-label={SHOP_COPY.tabsLabel}>
            {(["skin", "decoration"] as const).map((tab) => (
              <button key={tab} type="button" className={styles.tab} aria-pressed={kind === tab} onClick={() => selectTab(tab)}>
                {SHOP_COPY.tabs[tab]}
              </button>
            ))}
          </div>
          <ul ref={grid} className={styles.grid} onKeyDown={onGridKey} data-kit-part="shopGrid">
            {shown.map((good) => {
              const open = islandOpen(save, good.item.island);
              const owned = good.kind === "skin" ? ownsSkin(save, good.item.id) : false;
              const isWorn = good.kind === "skin" && worn === good.item.id;
              const short = coinsShort(save, good.item.price);
              const status = !open ? SHOP_COPY.opensWith(islandName(good.item.island)) : owned ? (isWorn ? SHOP_COPY.wearingTag : SHOP_COPY.owned) : short > 0 ? SHOP_COPY.moreCoins(short) : SHOP_COPY.priceText(good.item.price);
              return (
                <li key={good.item.id}>
                  <button
                    type="button"
                    className={styles.card}
                    aria-pressed={picked !== null && picked.item.id === good.item.id}
                    aria-label={SHOP_COPY.cardLabel(good.item.name, status)}
                    data-closed={open ? undefined : "true"}
                    data-good={good.item.id}
                    onClick={() => choose(good)}
                  >
                    <span className={styles.pic} style={{ background: hexOf(good) }} data-silhouette={open ? undefined : "true"} aria-hidden="true" />
                    <span className={styles.name}>{open ? good.item.name : "?"}</span>
                    <span className={`${styles.price} ${owned ? styles.tag : short > 0 && open ? styles.short : ""}`}>{status}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className={styles.pager}>
            <button type="button" className={`${plain.btn} ${plain.secondary}`} disabled={page === 0} onClick={() => turnTo(page - 1)}>
              {SHOP_COPY.prev}
            </button>
            <span className={styles.pageNote}>{SHOP_COPY.pageOf(page + 1, pages)}</span>
            <button type="button" className={`${plain.btn} ${plain.secondary}`} disabled={page >= pages - 1} onClick={() => turnTo(page + 1)}>
              {SHOP_COPY.next}
            </button>
          </div>
          {placingDeco !== undefined && placingDeco !== null ? (
            <PlacePanel
              save={save}
              name={placingDeco.name}
              id={placingDeco.id}
              onPlace={(slot) => {
                if (apply((current, at) => putOnFarm(current, placingDeco.id, slot, at))) setMessage(SHOP_COPY.placedAt(placingDeco.name, slot));
              }}
              onDone={() => setPlacing(null)}
            />
          ) : (
            picked !== null && (
              <div className={styles.act}>
                <button type="button" className={`${plain.btn} ${plain.primary}`} disabled={action(picked).disabled} onClick={() => perform(picked, action(picked).does)} data-kit-part="shopAction">
                  {action(picked).label}
                </button>
                {action(picked).note !== "" && <p className={`${styles.status} ${styles.short}`}>{action(picked).note}</p>}
              </div>
            )
          )}
          <p className={styles.status} role="status" aria-live="polite">
            {message}
          </p>
          {kind === "decoration" && standing.length > 0 && (
            <div>
              <h2 className={plain.h2}>{SHOP_COPY.standing}</h2>
              <ul className={styles.standing}>
                {standing.map((piece) => {
                  const name = decorationById(piece.item)?.name ?? piece.item;
                  return (
                    <li key={piece.slot} className={styles.standRow}>
                      <span>{SHOP_COPY.placedAt(name, piece.slot)}</span>
                      <span>
                        <button type="button" className={`${plain.btn} ${plain.secondary}`} onClick={() => apply((current, at) => turnPlaced(current, piece.slot, at))}>
                          {SHOP_COPY.turn}
                        </button>{" "}
                        <button type="button" className={`${plain.btn} ${plain.secondary}`} onClick={() => apply((current, at) => takeAway(current, piece.slot, at))}>
                          {SHOP_COPY.takeAway}
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className={plain.note}>{SHOP_COPY.takeAwayNote}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Put it on your farm": the free places as wooden pegs, picked with a click or the keyboard. */
function PlacePanel({ save, name, id, onPlace, onDone }: { readonly save: Save; readonly name: string; readonly id: string; readonly onPlace: (slot: number) => void; readonly onDone: () => void }): ReactElement {
  const free = freeSlots(save);
  const left = unplacedCopies(save, id);
  return (
    <div className={styles.act} data-kit-part="placePanel">
      <h2 className={plain.h2}>{SHOP_COPY.placePanelTitle(name)}</h2>
      <p className={plain.note}>{free.length === 0 || left <= 0 ? SHOP_COPY.noFreePlace : SHOP_COPY.placeHint}</p>
      <ul className={styles.places}>
        {free.slice(0, 12).map((slot) => (
          <li key={slot}>
            <button type="button" className={styles.peg} disabled={left <= 0} aria-label={SHOP_COPY.freePlace(slot)} onClick={() => onPlace(slot)}>
              {slot + 1}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={`${plain.btn} ${plain.secondary}`} onClick={onDone}>
        {SHOP_COPY.done}
      </button>
    </div>
  );
}
