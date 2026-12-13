import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // M1 step 7 (bug S4): the engine jar, its hash and the golden snapshot id are read from disk at run time by
  // the sandbox runner, so file tracing cannot see them; bundle them into the /api/run function explicitly.
  // build/farmbots/* is produced by scripts/runner/vercel-build.mjs (vercel.ts buildCommand) before `next build`.
  outputFileTracingIncludes: {
    "/api/run": ["./build/farmbots/farmbots.jar", "./build/farmbots/engine-hash.json", "./runner/snapshot.json"],
  },
};

export default nextConfig;
