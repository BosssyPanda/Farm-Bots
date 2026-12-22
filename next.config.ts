import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // BotID runs only in a build made on Vercel (AGENTS.md §5.2). The route reads VERCEL at run time; the browser half
  // (instrumentation-client.ts) cannot, so the build's VERCEL is baked into the bundle here, at build time. A local
  // build bakes "", so `next build && next start` sends runs without BotID, whose challenge script only Vercel serves.
  env: {
    FARM_BOTS_BOTID: process.env.VERCEL ? "on" : "",
  },
  // M1 step 7 (bug S4): the engine jar, its hash and the golden snapshot id are read from disk at run time by
  // the sandbox runner, so file tracing cannot see them; bundle them into the /api/run function explicitly.
  // build/farmbots/* is produced by scripts/runner/vercel-build.mjs (vercel.ts buildCommand) before `next build`.
  outputFileTracingIncludes: {
    "/island/[id]": ["./content/islands/*/objectives/*/solution/*.java"],
    "/api/run": ["./build/farmbots/farmbots.jar", "./build/farmbots/engine-hash.json", "./runner/snapshot.json"],
  },
};

export default nextConfig;
