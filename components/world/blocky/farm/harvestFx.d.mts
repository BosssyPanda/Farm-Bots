/** Types for harvestFx.mjs (the harvest's reward as pure maths). Keep in step with the implementation. */
export type HarvestStyle = "bouncy" | "crisp" | "shower";
export const STYLES: ReadonlyArray<HarvestStyle>;
export const REDUCED_LAND: number;
export const GOLDEN_COINS: number;
export const MAX_BOXES_PER_HARVEST: number;
export const CART_BED_Y: number;

/** A cube: centre, size, turn (applied z, then y, then x), colour, glow (0 plain, above 0 lit for the bloom). */
export interface FxBox {
  x: number; y: number; z: number;
  sx: number; sy: number; sz: number;
  rx: number; ry: number; rz: number;
  hex: number;
  glow: number;
}
export interface HarvestFxOptions {
  style: HarvestStyle;
  /** Seconds since the crop was taken; below 0 draws nothing. */
  t: number;
  /** The tile's centre [x, z] and where the cart stands NOW [x, z], metres: the flight homes in on it every frame. */
  from: readonly [number, number];
  cart: readonly [number, number];
  crop: string;
  /** 1 for the first harvest of a row, 2 for the next, and so on. */
  streak?: number;
  golden?: boolean;
  /** No flight: the crop is gone, the sign counts after REDUCED_LAND. */
  reduced?: boolean;
  bossy?: readonly [number, number];
  /** Where the crop landed (its cart's place then): the thump, dust and +10 stay there. Optional; default `cart`. */
  landed?: readonly [number, number];
  /** The point sparks fly to ("crisp"): the coin sign, [x, y, z]. */
  sign?: readonly [number, number, number];
}
export interface HarvestFxResult {
  boxes: FxBox[];
  /** Seconds after the harvest when the crop is in the cart (the sign counts up then). */
  landAt: number;
  cartDy: number;
  cartSquash: number;
  /** 0..1: the streak number's jump. */
  hop: number;
  duration: number;
  /** Golden: seconds of the burst; -1 when not golden. */
  burstAt: number;
}
export function harvestFx(options: HarvestFxOptions): HarvestFxResult;
export function glyphs(text: string, at: readonly [number, number, number], px: number, hex: number, glow?: number, visible?: boolean, euler?: readonly [number, number, number], outline?: number): FxBox[];
/** The streak number clear above Bossy on the screen: 1.9 m above `headAt` along the camera's up, turned to face it (`cameraQuaternion` [x, y, z, w]). */
export function streakBoxes(streak: number, headAt: readonly [number, number, number], hop: number, style?: HarvestStyle, cameraQuaternion?: readonly [number, number, number, number]): FxBox[];
export function signBoxes(at: readonly [number, number, number], count: number, pop?: number): FxBox[];
export function cartBoxes(x: number, z: number, dy?: number, sq?: number): FxBox[];
export function loadBoxes(cartAt: readonly [number, number], landed: ReadonlyArray<{ crop: string; golden: boolean }>, dy?: number): FxBox[];
