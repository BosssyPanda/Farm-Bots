/**
 * Each island's placeholder landmark, by id. `ambient` marks landmarks with parts that move on their own
 * (windmill blades): an island scene showing one sets the render governor's ambient tier (the display's rate since founder answer line 183) unless
 * motion is reduced. The Record type makes the map complete for every IslandId.
 */
import type { ComponentType } from "react";
import { ArchiveTowerLandmark } from "./archive-tower/ArchiveTower";
import { ClockworkWorkshopLandmark } from "./clockwork-workshop/ClockworkWorkshop";
import { HarborWarehouseLandmark } from "./harbor-warehouse/HarborWarehouse";
import { HedgeMazeLandmark } from "./hedge-maze/HedgeMaze";
import { HomeFarmLandmark } from "./home-farm/HomeFarm";
import type { LandmarkProps } from "./landmarkProps";
import { MarketTownLandmark } from "./market-town/MarketTown";
import { ObservatoryLandmark } from "./observatory/Observatory";
import type { IslandId } from "./registry";
import { SignalLighthouseLandmark } from "./signal-lighthouse/SignalLighthouse";
import { WindmillWorksLandmark } from "./windmill-works/WindmillWorks";

export interface IslandLandmark {
  readonly Landmark: ComponentType<LandmarkProps>;
  readonly ambient: boolean;
}

export const ISLAND_LANDMARKS: Readonly<Record<IslandId, IslandLandmark>> = Object.freeze({
  "home-farm": { Landmark: HomeFarmLandmark, ambient: true },
  "market-town": { Landmark: MarketTownLandmark, ambient: false },
  "harbor-warehouse": { Landmark: HarborWarehouseLandmark, ambient: false },
  "clockwork-workshop": { Landmark: ClockworkWorkshopLandmark, ambient: false },
  "archive-tower": { Landmark: ArchiveTowerLandmark, ambient: false },
  "signal-lighthouse": { Landmark: SignalLighthouseLandmark, ambient: false },
  "windmill-works": { Landmark: WindmillWorksLandmark, ambient: true },
  "hedge-maze": { Landmark: HedgeMazeLandmark, ambient: false },
  observatory: { Landmark: ObservatoryLandmark, ambient: false },
});
