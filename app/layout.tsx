import type { Metadata } from "next";
import type { ReactNode } from "react";
// Fonts before globals.css, as in v1, so the font and v1 stylesheets keep their order.
import { fontVariables } from "@/lib/ui/fonts";
import AppMotionConfig from "@/components/AppMotionConfig";
import "./globals.css";

export const metadata: Metadata = {
  title: "Farm Bots",
  description: "Learn Java by writing real code to automate a farming drone.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <AppMotionConfig>{children}</AppMotionConfig>
      </body>
    </html>
  );
}
