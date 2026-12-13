/** /settings (brief-ui-w2 step 4): only the controls that work today. */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { SettingsForm } from "@/components/screens/settings/SettingsForm";
import { SETTINGS_COPY } from "./copy";

export const metadata: Metadata = { title: SETTINGS_COPY.pageTitle };

export default function SettingsPage(): ReactElement {
  return (
    <AppShell current="settings">
      <SettingsForm />
    </AppShell>
  );
}
