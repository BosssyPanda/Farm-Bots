// Vercel project configuration (replaces vercel.json).
// A plain object export is enough: the optional @vercel/config package only adds types and helpers.
// The project's dashboard Framework Preset still says "Other"; this file overrides it on every deploy.
// Docs: https://vercel.com/docs/project-configuration/vercel-ts
export const config = {
  framework: "nextjs",
  // M1 step 7 (bug S4): builds build/farmbots/farmbots.jar (downloading the pinned Corretto 17 if the build
  // image has no JDK 17) and then runs `next build`.
  buildCommand: "node scripts/runner/vercel-build.mjs",
};
