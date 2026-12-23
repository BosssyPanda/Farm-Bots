/**
 * /skills: the skill map as a growing tree (the owner's pick of 23 Dec 2026). The page is a full-window scene with its own signs;
 * the island names come from the registry on the server, the states from the save in the browser (SkillMapFromSave).
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { DsRoot } from "@/components/ui/DsRoot";
import { SKILL_COPY } from "@/components/screens/skills/copy";
import { SkillMapFromSave } from "@/components/screens/skills/SkillMapFromSave";
import { PrefsSync } from "@/components/screens/PrefsSync";
import { TextScaleSync } from "@/components/screens/TextScaleSync";
import { listIslands } from "@/components/world/islands/registry";

export const metadata: Metadata = { title: SKILL_COPY.pageTitle };

export default function SkillsPage(): ReactElement {
  const islands = listIslands().map((island) => ({ id: island.id, name: island.name }));
  return (
    <DsRoot>
      <PrefsSync />
      <TextScaleSync />
      <main id="main">
        <SkillMapFromSave islands={islands} />
      </main>
    </DsRoot>
  );
}
