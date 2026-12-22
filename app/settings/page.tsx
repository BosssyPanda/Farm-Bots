/** /settings (brief-ui-w2 step 4): only the controls that work today. */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { PlainShell } from "@/components/screens/plain/PlainShell";
import { SettingsForm } from "@/components/screens/settings/SettingsForm";
import { settingsBackTo } from "./backTo";
import { SETTINGS_COPY } from "./copy";

export const metadata: Metadata = { title: SETTINGS_COPY.pageTitle };

interface SettingsPageProps {
  /** Read only for ?island= (the Menu on an island sends it): the page is then rendered per request. */
  readonly searchParams?: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

export default async function SettingsPage({ searchParams }: SettingsPageProps): Promise<ReactElement> {
  const backTo = settingsBackTo(await searchParams);
  return (
    <PlainShell current="settings" live={{ island: backTo }}>
      <SettingsForm backTo={backTo} />
    </PlainShell>
  );
}
