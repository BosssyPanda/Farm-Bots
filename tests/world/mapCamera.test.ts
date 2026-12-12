// @vitest-environment node
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  MAP_CAMERA_FAR_M,
  MAP_CAMERA_NEAR_M,
  MAP_EDGE_SPARE_PX,
  MAP_LABEL_BOX,
  MAP_TILT_DEG,
  mapAnchors,
  mapCameraPose,
  projectToViewport,
  type ScreenAnchor,
  type Viewport,
} from "@/components/world/map/mapCamera";
import { listIslands, type IslandId } from "@/components/world/islands/registry";

/** The brief's four container sizes (CSS px). */
const VIEWPORTS: ReadonlyArray<Viewport> = [
  { width: 1024, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];
const ARC: ReadonlyArray<IslandId> = [
  "market-town",
  "harbor-warehouse",
  "clockwork-workshop",
  "archive-tower",
  "signal-lighthouse",
  "windmill-works",
];
const HL: ReadonlyArray<IslandId> = ["hedge-maze", "observatory"];
const CIRCLE_SAMPLES = 16;
const PIXEL_TOLERANCE = 1e-6;

const label = (anchor: ScreenAnchor) => ({
  left: anchor.x - MAP_LABEL_BOX.width / 2,
  right: anchor.x + MAP_LABEL_BOX.width / 2,
  top: anchor.y + MAP_LABEL_BOX.top,
  bottom: anchor.y + MAP_LABEL_BOX.top + MAP_LABEL_BOX.height,
});

describe.each(VIEWPORTS)("the World Map camera at $width x $height", (viewport) => {
  const anchors = mapAnchors(viewport);
  const entries = Object.entries(anchors) as Array<[IslandId, ScreenAnchor]>;

  it("shows every island's anchor", () => {
    expect(entries).toHaveLength(9);
    for (const [id, anchor] of entries) expect(anchor.visible, id).toBe(true);
  });

  it("keeps every label box inside the container with 16 px to spare", () => {
    expect(MAP_EDGE_SPARE_PX).toBe(16);
    for (const [id, anchor] of entries) {
      const box = label(anchor);
      expect(box.left, id).toBeGreaterThanOrEqual(MAP_EDGE_SPARE_PX);
      expect(box.right, id).toBeLessThanOrEqual(viewport.width - MAP_EDGE_SPARE_PX);
      expect(box.top, id).toBeGreaterThanOrEqual(MAP_EDGE_SPARE_PX);
      expect(box.bottom, id).toBeLessThanOrEqual(viewport.height - MAP_EDGE_SPARE_PX);
    }
  });

  it("never overlaps two label boxes", () => {
    for (let first = 0; first < entries.length; first += 1) {
      for (let second = first + 1; second < entries.length; second += 1) {
        const [idA, a] = entries[first];
        const [idB, b] = entries[second];
        const apart = Math.abs(a.x - b.x) >= MAP_LABEL_BOX.width || Math.abs(a.y - b.y) >= MAP_LABEL_BOX.height;
        expect(apart, `${idA} and ${idB}`).toBe(true);
      }
    }
  });

  it("puts Home Farm lowest, the arc left to right in unlock order, and both HL islands above the arc", () => {
    for (const [id, anchor] of entries) if (id !== "home-farm") expect(anchors["home-farm"].y, id).toBeGreaterThan(anchor.y);
    for (let index = 1; index < ARC.length; index += 1) {
      expect(anchors[ARC[index]].x, ARC[index]).toBeGreaterThan(anchors[ARC[index - 1]].x);
    }
    const highestArc = Math.min(...ARC.map((id) => anchors[id].y));
    for (const id of HL) expect(anchors[id].y, id).toBeLessThan(highestArc);
  });

  it("fits every island's footprint (anchor plus or minus its radius) inside the container", () => {
    const pose = mapCameraPose(viewport);
    for (const island of listIslands()) {
      for (let sample = 0; sample < CIRCLE_SAMPLES; sample += 1) {
        const angle = (sample / CIRCLE_SAMPLES) * Math.PI * 2;
        const point = {
          x: island.world.anchor.x + island.world.radius * Math.cos(angle),
          y: 0,
          z: island.world.anchor.z + island.world.radius * Math.sin(angle),
        };
        expect(projectToViewport(pose, viewport, point).visible, island.id).toBe(true);
      }
    }
  });

  it("places each anchor exactly where three.js projects it with the pose the canvas gets", () => {
    const pose = mapCameraPose(viewport);
    const camera = new PerspectiveCamera(pose.fov, viewport.width / viewport.height, MAP_CAMERA_NEAR_M, MAP_CAMERA_FAR_M);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.lookAt(pose.target.x, pose.target.y, pose.target.z);
    camera.updateMatrixWorld();
    for (const island of listIslands()) {
      const ndc = new Vector3(island.world.anchor.x, 0, island.world.anchor.z).project(camera);
      expect(anchors[island.id].x).toBeCloseTo(((ndc.x + 1) / 2) * viewport.width, -Math.log10(PIXEL_TOLERANCE));
      expect(anchors[island.id].y).toBeCloseTo(((1 - ndc.y) / 2) * viewport.height, -Math.log10(PIXEL_TOLERANCE));
    }
  });
});

describe("mapCameraPose", () => {
  const viewport = VIEWPORTS[0];

  it("looks north from the south at a fixed tilt, solved from the viewport rather than hard-coded", () => {
    const pose = mapCameraPose(viewport);
    expect(pose.fov).toBe(30);
    expect(pose.position.x).toBeCloseTo(pose.target.x, 9);
    expect(pose.target.y).toBe(0);
    const tilt = Math.atan2(pose.position.y - pose.target.y, pose.position.z - pose.target.z) * (180 / Math.PI);
    expect(tilt).toBeCloseTo(MAP_TILT_DEG, 9);
    const wide = mapCameraPose({ width: 1920, height: 1080 });
    expect(wide.position).not.toEqual(pose.position);
  });

  it("gives the same pose for the same viewport", () => {
    expect(mapCameraPose({ ...viewport })).toEqual(mapCameraPose(viewport));
  });

  it("refuses a viewport with no area", () => {
    expect(() => mapCameraPose({ width: 0, height: 768 })).toThrow(RangeError);
    expect(() => mapCameraPose({ width: 1024, height: Number.NaN })).toThrow(RangeError);
    expect(() => mapAnchors({ width: -1, height: 768 })).toThrow(RangeError);
  });
});

describe("projectToViewport", () => {
  const viewport = VIEWPORTS[0];
  const pose = mapCameraPose(viewport);

  it("reports a point behind the camera as not visible", () => {
    const behind = {
      x: pose.position.x,
      y: pose.position.y + (pose.position.y - pose.target.y),
      z: pose.position.z + (pose.position.z - pose.target.z),
    };
    expect(projectToViewport(pose, viewport, behind).visible).toBe(false);
  });

  it("reports a point in front of the camera but outside the container as not visible", () => {
    const farEast = { x: 10_000, y: 0, z: pose.target.z };
    const anchor = projectToViewport(pose, viewport, farEast);
    expect(anchor.visible).toBe(false);
    expect(anchor.x).toBeGreaterThan(viewport.width);
  });

  it("puts the target at the centre of the container", () => {
    const centre = projectToViewport(pose, viewport, pose.target);
    expect(centre).toEqual({ x: viewport.width / 2, y: viewport.height / 2, visible: true });
  });
});
