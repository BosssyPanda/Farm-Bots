import prebuiltCatalog from "@/lib/objectiveCatalog.generated.json";
import type { ObjectiveCatalog } from "@/lib/types";

// The v1 objective catalog for the v1 page, from the prebuilt JSON: no runner and no JVM (M1 step 6; the v2
// runners have no catalog command). M1 step 10 bundles the v2 catalog (lib/content) into the client instead.
export const runtime = "nodejs";

export async function GET(): Promise<Response> {
  return Response.json(prebuiltCatalog as ObjectiveCatalog);
}
