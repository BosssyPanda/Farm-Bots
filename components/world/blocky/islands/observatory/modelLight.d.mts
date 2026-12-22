/** Types for modelLight.mjs. Keep in step with the implementation. */
export interface ModelData {
  height: number;
  parts: Record<string, { pivot: number[]; boxes: ReadonlyArray<ReadonlyArray<number | string>> }>;
}

/** Per part, per box: [warm, cool] light, or null for an emissive box. */
export type ModelLight = Record<string, Array<[number, number] | null>>;

export function bakeModelLight(args: { model: ModelData; world: { lightAt(x: number, y: number, z: number): [number, number] }; origin: readonly number[] }): ModelLight;
