"use client";
/**
 * The shop (owner pick "Catalogue", 2026-12-23): a page of its own beside the living island, like Settings. Left: the real 3D Bossy on a
 * round wooden base, wearing what the player points at (a decoration stands on the base with a small Bossy beside it). Right: the kit's
 * clipboard with its metal clip: tabs "Panda skins" and "Farm decorations", 6 cards a page with the real pictures (modelShot), one large
 * wooden button that says exactly what happens, and Back / Next. The save is the only truth (lib/game/shop.ts): a press that cannot buy
 * changes nothing, and a second press within the same moment never buys twice. Placing a decoration folds the clipboard away and
 * happens on Home Farm itself (PlaceLayer). Everything works from the keyboard: Tab to a card, arrows move between cards, Page Up and
 * Page Down turn the page.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { DECORATIONS, GIFTS, SKINS, skinById, type Decoration, type Skin } from "@/content/economy/shop";
import { getIsland } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { requestCamera, setWorldInsets } from "@/lib/stores/cockpit";
import { buyGood, coinsShort, freeSlotsFor, islandOpen, ownsSkin, unplacedCopies, wear, wornSkin, type GoodKind } from "@/lib/game/shop";
import type { Result, Save } from "@/lib/save/types";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import plain from "@/components/screens/plain/plain.module.css";
import { PlaceLayer } from "./PlaceLayer";
import { SHOP_COPY } from "./copy";
import { ShopStand } from "./ShopStand";
import { useShopPictures } from "./shopPictures";
import styles from "./shop.module.css";

const PAGE_SIZE = 6;
/** A second press this soon after a buy is the same press (a double click). */
const SAME_PRESS_MS = 700;
const PICTURE_SIZE = 192;

interface Place {
  readonly slot: number;
  readonly w: number;
  readonly d: number;
}

type Good = { readonly kind: "skin"; readonly item: Skin } | { readonly kind: "decoration"; readonly item: Decoration };

/** The skins, or the decorations with the gifts the player has won in front (a full shelf of the album gives 1; a gift has no price). */
function goodsOf(kind: GoodKind, won: readonly string[]): readonly Good[] {
  if (kind === "skin") return SKINS.map((item): Good => ({ kind: "skin", item }));
  const gifts = GIFTS.filter((gift) => won.includes(gift.id)).map((gift): Decoration => ({ ...gift, look: "", price: 0, island: "home-farm" }));
  return [...gifts, ...DECORATIONS].map((item): Good => ({ kind: "decoration", item }));
}

const isGift = (id: string): boolean => GIFTS.some((gift) => gift.id === id);
const NO_GIFTS: readonly string[] = [];

/** The thing the album sends the player here to put down ("/shop?place=golden-scarecrow"). */
function askedThing(): string | null {
  return typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("place");
}

function islandName(id: string): string {
  return getIsland(id as IslandId).name;
}

const colourOf = (good: Good): string => (good.kind === "skin" ? good.item.hex : "#C9A66B");

function Coin(): ReactElement {
  return <span className={styles.coinIcon} aria-hidden="true" />;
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
  const [places, setPlaces] = useState<readonly Place[] | null>(null);
  const lastBuy = useRef<{ readonly id: string; readonly at: number } | null>(null);
  const grid = useRef<HTMLUListElement>(null);

  // The farm's places and their sizes (loaded with the shop): a decoration is bought only when there is a free place it fits on.
  useEffect(() => {
    let live = true;
    void import("@/components/world/blocky/decor/index.mjs").then((decor) => {
      if (live) setPlaces(decor.PLACES as readonly Place[]);
    });
    return () => {
      live = false;
    };
  }, []);

  // The whole island stands behind the counter, whatever the page before looked at (the field of a lesson or the farm).
  useEffect(() => requestCamera("reset"), []);

  // The island is framed beside the clipboard; while a thing is being placed nothing covers it (the stage reads these).
  const isPlacing = placing !== null;
  useEffect(() => {
    setWorldInsets(isPlacing ? { top: 70, right: 0, bottom: 90, left: 0 } : { top: 76, right: Math.min(640, window.innerWidth * 0.58) + 44, bottom: 0, left: 0 });
    return () => setWorldInsets({ top: 0, right: 0, bottom: 0, left: 0 });
  }, [isPlacing]);

  const save: Save | null = progress === null ? null : progress.save;
  const won = save?.cosmetics.setRewards ?? NO_GIFTS;
  const goods = useMemo(() => goodsOf(kind, won), [kind, won]);
  // From the album: placing starts at once, when the thing is the player's and not on the farm yet.
  const [asked, setAsked] = useState<string | null>(askedThing);
  if (save !== null && asked !== null) {
    setAsked(null);
    if (unplacedCopies(save, asked) > 0) {
      setKind("decoration");
      setPage(Math.max(0, Math.floor(goodsOf("decoration", won).findIndex((good) => good.item.id === asked) / PAGE_SIZE)));
      setPickedId(asked);
      setPlacing(asked);
    }
  }
  const pages = Math.ceil(goods.length / PAGE_SIZE);
  const shown = goods.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);
  const picked = goods.find((good) => good.item.id === pickedId) ?? shown[0] ?? null;
  const pictures = useShopPictures(shown.map((good) => good.item.id), PICTURE_SIZE);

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

  const selectTab = (tab: GoodKind): void => {
    // Leaving a tab puts the page and the pick back at the start of the other one.
    setKind(tab);
    setPage(0);
    setPickedId(null);
    setPlacing(null);
    setMessage("");
  };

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
  const pointedSkin = picked !== null && picked.kind === "skin" && islandOpen(save, picked.item.island) ? picked.item : undefined;
  const dressed: Skin | undefined = pointedSkin ?? skinById(worn);
  const trying = dressed === undefined ? "" : dressed.name;
  const pointedDecoration = picked !== null && picked.kind === "decoration" && islandOpen(save, picked.item.island) ? picked.item.id : null;

  const buy = (good: Good): void => {
    const now = Date.now();
    const last = lastBuy.current;
    if (last !== null && last.id === good.item.id && now - last.at < SAME_PRESS_MS) return;
    lastBuy.current = { id: good.item.id, at: now };
    if (!apply((current, at) => buyGood(current, good.kind, good.item.id, at, good.kind === "decoration" ? places ?? [] : undefined))) {
      if (good.kind === "decoration") setMessage(SHOP_COPY.noFreePlace);
      return;
    }
    setFlyKey((key) => key + 1);
    setMessage(SHOP_COPY.bought(good.item.name));
    if (good.kind === "skin") setHopKey((key) => key + 1);
    else setPlacing(good.item.id);
  };

  const onWear = (id: string): void => {
    if (apply((current, at) => wear(current, id, at))) setHopKey((key) => key + 1);
  };

  /** What the one big button says and does for a good; null when the island is closed (the card says it, there is no button). */
  const action = (good: Good): { readonly label: string; readonly disabled: boolean; readonly does: "buy" | "wear" | "place" | "none"; readonly note: string } | null => {
    if (!islandOpen(save, good.item.island)) return null;
    if (good.kind === "skin") {
      if (ownsSkin(save, good.item.id)) {
        const wearing = worn === good.item.id;
        return { label: wearing ? SHOP_COPY.wearing : SHOP_COPY.wear, disabled: wearing, does: "wear", note: "" };
      }
    } else if (unplacedCopies(save, good.item.id) > 0) {
      return { label: SHOP_COPY.putOnFarm, disabled: false, does: "place", note: SHOP_COPY.yourThings(unplacedCopies(save, good.item.id)) };
    }
    if (isGift(good.item.id)) return { label: SHOP_COPY.owned, disabled: true, does: "none", note: "" };
    const short = coinsShort(save, good.item.price);
    // No free place it fits on: nothing is spent, and the button says why.
    const nowhere = good.kind === "decoration" && places !== null && freeSlotsFor(save, good.item.id, places).length === 0;
    return { label: SHOP_COPY.buy(good.item.name, good.item.price), disabled: short > 0 || nowhere || (good.kind === "decoration" && places === null), does: "buy", note: nowhere ? SHOP_COPY.noFreePlace : short > 0 ? SHOP_COPY.tooDear(short) : "" };
  };
  const perform = (good: Good, does: "buy" | "wear" | "place" | "none"): void => {
    if (does === "buy") buy(good);
    else if (does === "wear") onWear(good.item.id);
    else if (does === "place") setPlacing(good.item.id);
  };
  const act = picked === null ? null : action(picked);

  return (
    <div className={styles.shop} data-placing={placing !== null ? "true" : undefined}>
      <ShopStand skin={dressed === undefined ? null : dressed.id} decoration={pointedDecoration} hopKey={hopKey} hidden={placing !== null} />
      <p className={styles.trying} aria-live="polite" data-kit-part="tryingOn" data-hidden={placing !== null ? "true" : undefined}>
        {picked !== null && picked.kind === "decoration" ? SHOP_COPY.pointing(picked.item.name) : SHOP_COPY.tryingOn(trying)}
      </p>
      <div className={styles.clip} data-folded={placing !== null ? "true" : undefined} inert={placing !== null}>
        <span className={styles.metalClip} aria-hidden="true" />
        <div className={styles.paper}>
          <div className={styles.head2}>
            <h1 className={styles.h1}>{SHOP_COPY.heading}</h1>
            <p className={styles.coins} data-kit-part="shopCoins">
              <Coin />
              {SHOP_COPY.coinsLabel(save.coins.count)}
              {flyKey > 0 && <span key={flyKey} className={styles.coin} aria-hidden="true" />}
            </p>
          </div>
          <div className={styles.tabs} role="group" aria-label={SHOP_COPY.tabsLabel}>
            {(["skin", "decoration"] as const).map((tab) => (
              <button key={tab} type="button" className={styles.tab} aria-pressed={kind === tab} onClick={() => selectTab(tab)}>
                {SHOP_COPY.tabCount(SHOP_COPY.tabs[tab], goodsOf(tab, won).length)}
              </button>
            ))}
          </div>
          <ul ref={grid} className={styles.grid} onKeyDown={onGridKey} data-kit-part="shopGrid">
            {shown.map((good) => {
              const open = islandOpen(save, good.item.island);
              const owned = good.kind === "skin" ? ownsSkin(save, good.item.id) : isGift(good.item.id);
              const isWorn = good.kind === "skin" && worn === good.item.id;
              const short = coinsShort(save, good.item.price);
              const status = !open ? SHOP_COPY.opensWith(islandName(good.item.island)) : owned ? (isWorn ? SHOP_COPY.wearingTag : SHOP_COPY.owned) : short > 0 ? SHOP_COPY.moreCoins(short) : SHOP_COPY.priceText(good.item.price);
              const picture = pictures.get(good.item.id);
              return (
                <li key={good.item.id}>
                  <button
                    type="button"
                    className={styles.card}
                    aria-pressed={picked !== null && picked.item.id === good.item.id}
                    data-closed={open ? undefined : "true"}
                    data-good={good.item.id}
                    onClick={() => choose(good)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser */}
                    {picture !== undefined ? <img className={styles.pic} src={open ? picture.url : picture.silhouette} alt="" /> : <span className={styles.pic} style={{ background: open ? colourOf(good) : "#6a5a4a" }} aria-hidden="true" />}
                    <span className={styles.name}>{good.item.name}</span>
                    {/* The card's own words are its spoken name: "Straw Hat, 150 more coins". */}
                    <span className={styles.srOnly}>, </span>
                    <span className={`${styles.price} ${owned ? styles.tag : short > 0 && open ? styles.short : ""}`}>
                      {open && !owned && short <= 0 && <Coin />}
                      {status}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className={styles.hint}>{SHOP_COPY.hint[kind]}</p>
          <div className={styles.act}>
            {act !== null && picked !== null && (
              <button type="button" className={`${plain.btn} ${plain.primary} ${plain.big}`} disabled={act.disabled} onClick={() => perform(picked, act.does)} data-kit-part="shopAction">
                {act.label}
              </button>
            )}
            <p className={`${styles.status} ${styles.short}`}>{act !== null ? act.note : ""}</p>
          </div>
          <div className={styles.pager}>
            <button type="button" className={styles.small} disabled={page === 0} onClick={() => turnTo(page - 1)}>
              {SHOP_COPY.prev}
            </button>
            <span className={styles.pageNote}>{SHOP_COPY.pageOf(page + 1, pages)}</span>
            <button type="button" className={styles.small} disabled={page >= pages - 1} onClick={() => turnTo(page + 1)}>
              {SHOP_COPY.next}
            </button>
          </div>
          <p className={styles.srOnly} role="status" aria-live="polite">
            {message}
          </p>
        </div>
      </div>
      {placing !== null && <PlaceLayer save={save} itemId={placing} apply={apply} onDone={() => setPlacing(null)} onPut={setMessage} />}
    </div>
  );
}

