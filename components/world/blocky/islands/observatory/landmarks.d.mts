/** Types for landmarks.mjs. Keep in step with the implementation. */
import type { Kit } from '../../grid.mjs';
import type { ModelData } from './modelLight.mjs';

export const LANDMARK: {
  kind: 'dome';
  build(kit: Kit, at: { x: number; z: number }, opts: { parts?: boolean }): void;
  size: number[];
  model: ModelData;
  rest: Record<string, { rx?: number; ry?: number; rz?: number }>;
  hidden: string[];
  parents: Record<string, string>;
};
