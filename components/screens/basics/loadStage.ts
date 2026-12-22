import type { CreateBasicsStage } from "@/lib/ui/basics/stageApi";

/** The one place the stage is imported: its own download, started when the screen mounts. */
export async function loadBasicsStage(): Promise<CreateBasicsStage> {
  const module = await import("@/components/world/basics/stage.mjs");
  return module.createBasicsStage as CreateBasicsStage;
}
