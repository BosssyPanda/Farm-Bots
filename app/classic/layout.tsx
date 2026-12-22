/**
 * The original game keeps its own name in the browser tab (founder answer line 171 renames only the remake to
 * "Aetherscript"; /classic stays as it was).
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Farm Bots" };

/** The old Farm Bots page leaves the public site (design.md change 11): 404 in production, as /dev does; previews keep it. */
export default function ClassicLayout({ children }: { children: ReactNode }): ReactNode {
  if (process.env.VERCEL_ENV === "production") notFound();
  return children;
}
