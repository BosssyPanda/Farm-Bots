import { afterEach, describe, expect, it, vi } from "vitest";
import DevLayout from "@/app/dev/layout";

/**
 * The developer pages (/dev/*) ship in every build but answer 404 on a production deployment: app/dev/layout.tsx
 * calls notFound() when VERCEL_ENV is "production", which Vercel sets at build and at run time. Previews and
 * development keep them.
 */
describe("developer pages on a production deployment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("answer 404 when VERCEL_ENV is production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    let thrown: unknown = null;
    try {
      DevLayout({ children: null });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).not.toBeNull();
    expect(String((thrown as { readonly digest?: unknown }).digest)).toMatch(/404|NOT_FOUND/);
  });

  it("render on a preview and in development", () => {
    for (const env of ["preview", "development", ""]) {
      vi.stubEnv("VERCEL_ENV", env);
      expect(() => DevLayout({ children: null })).not.toThrow();
    }
  });
});
