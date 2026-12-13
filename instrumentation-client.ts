// Client instrumentation (Next.js 15.3+, M1 step 8): BotID Basic attaches its challenge headers to the requests
// listed here, and the route (app/api/run/route.ts) checks them with checkBotId(). Only the run API is protected:
// it is the one route that starts a sandbox. A route that calls checkBotId() but is missing here sees every
// request as a bot, so keep this list and the route's check together. Vercel routes BotID's own requests, so
// next.config.ts needs no withBotId wrapper (Vercel docs, "Get Started with BotID", 2026-06).
//
// Both halves run only in a build made on Vercel: the route checks only when VERCEL is set at run time, and this
// half starts only when next.config.ts baked the build's VERCEL into FARM_BOTS_BOTID. Off Vercel the challenge
// script does not exist, so starting here made every Run of `next build && next start` fail before /api/run.
// Importing botid does nothing by itself (its package has no side effects); only initBotId wraps window.fetch.
import { initBotId } from "botid/client/core";

if (process.env.FARM_BOTS_BOTID === "on") {
  initBotId({
    protect: [{ path: "/api/run", method: "POST" }],
  });
}
