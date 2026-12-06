import { getRunner } from "@/lib/runner";
import prebuiltCatalog from "@/lib/objectiveCatalog.generated.json";
import { FALLBACK_CATALOG, type ObjectiveCatalog } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const catalog = await getRunner().catalog();
    return Response.json(catalog);
  } catch (error) {
    // The runner (local JVM) failed — serve the full prebuilt catalog so the UI
    // still gets every objective, not the 1-entry hard fallback.
    const catalog = (prebuiltCatalog as ObjectiveCatalog) ?? FALLBACK_CATALOG;
    return Response.json({
      ...catalog,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
