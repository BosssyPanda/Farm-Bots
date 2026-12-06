// @vitest-environment node
// ensureJacoco (scripts/lib/jacoco.mjs): downloads the pinned JaCoCo jars once, verifies their
// SHA-256 and reuses the cached copies (user ruling 2026-12-06, AGENTS.md §2 and §10).
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { JACOCO_JARS, JACOCO_VERSION, ensureJacoco } from "../../scripts/lib/jacoco.mjs";

const scratch = mkdtempSync(join(tmpdir(), "farm-bots-jacoco-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const sha256 = (text) => createHash("sha256").update(text).digest("hex");
const JARS = {
  agent: { path: "org.example/agent.jar", sha256: sha256("agent bytes") },
  cli: { path: "org.example/cli.jar", sha256: sha256("cli bytes") },
};
const BODIES = { "agent.jar": "agent bytes", "cli.jar": "cli bytes" };

/** A fetch stand-in that serves BODIES by file name (or `override`) and records each URL. */
function fakeFetch(override = {}) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const name = url.split("/").pop();
    const body = override[name] ?? BODIES[name];
    if (body === undefined) return new Response("not found", { status: 404 });
    return new Response(body, { status: 200 });
  };
  return { calls, fetchImpl };
}

describe("JACOCO_JARS", () => {
  it("pins version 0.8.16 jars from Maven Central coordinates with SHA-256 values", () => {
    expect(JACOCO_VERSION).toBe("0.8.16");
    expect(JACOCO_JARS.agent.path).toBe("org.jacoco.agent/0.8.16/org.jacoco.agent-0.8.16-runtime.jar");
    expect(JACOCO_JARS.cli.path).toBe("org.jacoco.cli/0.8.16/org.jacoco.cli-0.8.16-nodeps.jar");
    for (const jar of Object.values(JACOCO_JARS)) expect(jar.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("ensureJacoco", () => {
  it("downloads each jar once, verifies it and then serves the cached copy", async () => {
    const root = join(scratch, "fresh");
    const first = fakeFetch();
    const paths = await ensureJacoco({ root, jars: JARS, fetchImpl: first.fetchImpl });
    expect(first.calls).toEqual([
      "https://repo1.maven.org/maven2/org/jacoco/org.example/agent.jar",
      "https://repo1.maven.org/maven2/org/jacoco/org.example/cli.jar",
    ]);
    expect(readFileSync(paths.agent, "utf8")).toBe("agent bytes");
    expect(readFileSync(paths.cli, "utf8")).toBe("cli bytes");
    expect(paths.agent).toBe(join(root, "build", "tools", "jacoco-0.8.16", "agent.jar"));

    const second = fakeFetch();
    await ensureJacoco({ root, jars: JARS, fetchImpl: second.fetchImpl });
    expect(second.calls).toEqual([]);
  });

  it("refuses a download whose SHA-256 does not match and leaves no file behind", async () => {
    const root = join(scratch, "tampered");
    const { fetchImpl } = fakeFetch({ "agent.jar": "tampered bytes" });
    await expect(ensureJacoco({ root, jars: JARS, fetchImpl })).rejects.toThrow(/agent\.jar has SHA-256/);
    expect(existsSync(join(root, "build", "tools", "jacoco-0.8.16", "agent.jar"))).toBe(false);
    expect(existsSync(join(root, "build", "tools", "jacoco-0.8.16", "agent.jar.part"))).toBe(false);
  });

  it("replaces a corrupted cached jar with a verified download", async () => {
    const root = join(scratch, "corrupted");
    const dir = join(root, "build", "tools", "jacoco-0.8.16");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "agent.jar"), "truncated");
    const { calls, fetchImpl } = fakeFetch();
    const paths = await ensureJacoco({ root, jars: JARS, fetchImpl });
    expect(calls).toHaveLength(2);
    expect(readFileSync(paths.agent, "utf8")).toBe("agent bytes");
  });

  it("names the jar and the HTTP status when a download fails", async () => {
    const root = join(scratch, "missing");
    const { fetchImpl } = fakeFetch({ "cli.jar": undefined });
    const jars = { ...JARS, cli: { ...JARS.cli, path: "org.example/gone.jar" } };
    await expect(ensureJacoco({ root, jars, fetchImpl })).rejects.toThrow(/gone\.jar.*HTTP 404/);
  });
});
