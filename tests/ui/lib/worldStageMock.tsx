/**
 * [world]'s stage for unit tests (brief-ui-w3b: mock LazyWorldStage until it lands, and always in
 * jsdom, which has no WebGL): vi.mock("@/components/screens/worldStage", () => import("./lib/worldStageMock")).
 */
import type { ReactElement } from "react";

export function LazyWorldStage(): ReactElement {
  return <div data-testid="world-stage" />;
}
