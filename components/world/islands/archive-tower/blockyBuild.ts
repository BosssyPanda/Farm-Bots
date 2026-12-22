/**
 * Archive Tower's block build, run inside the island worker: the record-office island with its tower of stacked books, Ledger Floor, Result Wall,
 * folder rack, four buildings, Ink Well and inkfall, its two islets, and the site data its scene needs (the inkfall's box, the teal lamps, the
 * hanging lamps, the ginkgo crowns the leaves fall from, the islets' lanterns). Values from look-samples commit 8a8aeba, blocky/islands/archive/
 * (option B, the founder's pick). Worker-only: it imports the voxel build. Nothing in the payload is a function, a voxel world or a build report:
 * structured clone takes it all.
 */
import type { FallBox } from "@/components/world/blocky/island.mjs";
import type { MeshArrays } from "@/components/world/blocky/voxels-core.mjs";
import { buildArchiveTower, type ArchiveCrown, type ArchiveIsletBuild } from "@/components/world/blocky/islands/archive/build.mjs";
import { countsOf, islandPartOf, mainIslandPartOf, type IslandBuild, type IsletPart } from "@/components/world/host/islandPayload";

const BLOCK = 0.5;

type Point = readonly [number, number, number];

/** What Archive Tower's scene reads beyond the meshes (everything is data). */
export interface ArchiveSite {
  /** The inkfall off the south-east rim, in blocks. */
  readonly fall: FallBox;
  /** The teal lamp posts' glass centres, in blocks. */
  readonly tealGlows: ReadonlyArray<Point>;
  /** The six hanging lamps under the rim, in blocks. */
  readonly hanging: ReadonlyArray<Point>;
  /** The tree crowns, in blocks: the gold ginkgo leaves fall from the `ginkgo` ones. */
  readonly crowns: ReadonlyArray<ArchiveCrown>;
  /** Each islet's lantern and teal lamp positions, in blocks of that islet's own frame, in the order of `islets`. */
  readonly isletGlows: ReadonlyArray<ReadonlyArray<Point>>;
  readonly isletTealGlows: ReadonlyArray<ReadonlyArray<Point>>;
  /** How many yard props the plan placed (the inventory). */
  readonly clutter: number;
  /** The Ledger Floor's file strips and table cells, meshed apart from the island (the SQL floor hides them); null when there are none. */
  readonly ledger: MeshArrays | null;
}

/** One islet's part: its world and its details meshed together (island.finish did both), placed in metres as the sample's islets are. */
function isletPart(spec: ArchiveIsletBuild): IsletPart {
  return { ...islandPartOf(spec.mesh, spec.kit.bits, spec.world), at: [spec.x * BLOCK, spec.y * BLOCK, spec.z * BLOCK], fallBox: spec.fallBox };
}

export function buildArchiveTowerIsland(): IslandBuild<ArchiveSite> {
  const archive = buildArchiveTower();
  const main = mainIslandPartOf(archive.mesh, archive.kit, archive.world);
  return {
    island: main,
    islets: archive.islets.map(isletPart),
    site: {
      fall: archive.fallBox,
      tealGlows: archive.kit.tealGlows,
      hanging: archive.hanging,
      crowns: archive.crowns,
      isletGlows: archive.islets.map((islet) => islet.kit.glows),
      isletTealGlows: archive.islets.map((islet) => islet.kit.tealGlows),
      clutter: archive.report.placed,
      ledger: archive.mesh.ledger === undefined || archive.mesh.ledger.empty ? null : archive.mesh.ledger.toArrays(),
    },
    counts: countsOf(main, archive.kit),
  };
}
