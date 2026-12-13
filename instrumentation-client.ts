// Client instrumentation (Next.js 15.3+, M1 step 8): BotID Basic attaches its challenge headers to the requests
// listed here, and the route (app/api/run/route.ts) checks them with checkBotId(). Only the run API is protected:
// it is the one route that starts a sandbox. A route that calls checkBotId() but is missing here sees every
// request as a bot, so keep this list and the route's check together. Vercel routes BotID's own requests, so
// next.config.ts needs no wrapper (Vercel docs, "Get Started with BotID", 2026-06).
import { initBotId } from "botid/client/core";

initBotId({
  protect: [{ path: "/api/run", method: "POST" }],
});
