import { afterEach, describe, expect, it, vi } from "vitest";
import ClassicLayout from "@/app/classic/layout";

/**
 * The old Farm Bots page (/classic) leaves the public site (design.md change 11): app/classic/layout.tsx calls
 * notFound() when VERCEL_ENV is "production", as app/dev/layout.tsx does. Previews and development keep it.
 */
describe("the old Farm Bots page on a production deployment", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("answers 404 when VERCEL_ENV is production", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    let thrown: unknown = null;
    try {
      ClassicLayout({ children: null });
    } catch (error) {
      thrown = error;
    }
    expect(thrown).not.toBeNull();
    expect(String((thrown as { readonly digest?: unknown }).digest)).toMatch(/404|NOT_FOUND/);
  });

  it("renders on a preview, in development and with no VERCEL_ENV", () => {
    for (const env of ["preview", "development", ""]) {
      vi.stubEnv("VERCEL_ENV", env);
      expect(() => ClassicLayout({ children: null })).not.toThrow();
    }
  });
});
