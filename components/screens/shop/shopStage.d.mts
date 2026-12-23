/** Types for shopStage.mjs. Keep in step with the implementation. */
export interface ShopStage {
  setSkin(id: string | null): void;
  setDecoration(id: string | null): void;
  hop(): void;
  dispose(): void;
}
export function createShopStage(canvas: HTMLCanvasElement, options?: { reduced?: boolean }): Promise<ShopStage>;
