import type { CreateBasicsStage } from "@/lib/ui/basics/stageApi";

/** The one place the stage is imported: its own download, started when the screen mounts. */
export async function loadBasicsStage(): Promise<CreateBasicsStage> {
  const loaded = await import("@/components/world/basics/stage.mjs");
  return loaded.createBasicsStage as unknown as CreateBasicsStage;
}
