/** Types for shared/modelShot.mjs. Keep in step with the implementation. */
export interface ModelPicture {
  /** PNG data URL: the item in the game's golden light on a clear background, with a soft shadow. */
  url: string;
  /** PNG data URL: the same shape in one flat colour, for items the player cannot buy yet. */
  silhouette: string;
}
/** A still picture of a skin id or a decoration id (size x size pixels), made once and kept. `turn` in radians turns it (Math.PI shows the back). */
export function modelShot(id: string, size?: number, turn?: number): Promise<ModelPicture>;
/** Frees the picture renderer and its cache. */
export function disposeModelShot(): void;
