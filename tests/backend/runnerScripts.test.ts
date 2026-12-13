// @vitest-environment node
// M1 step 7 deploy scripts (scripts/runner/*): pinned-JDK checksum, snapshot.json writer, vercel-build decisions
// and java-env on Linux. No network, no Vercel, no JVM: downloads and spawns are injected.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs script without types
import { CORRETTO, Sha256MismatchError, matchesSha256, sha256File, verifySha256 } from "../../scripts/runner/corretto.mjs";
// @ts-expect-error plain .mjs script without types
import { JLINK_MODULES, SnapshotExistsError, buildScript, checkWritable, loadCredentials, parseDotenv, snapshotRecord, writeSnapshotFile } from "../../scripts/runner/snapshot.mjs";
// @ts-expect-error plain .mjs script without types
import { JDK_CACHE_DIR, provisionJdk, runVercelBuild } from "../../scripts/runner/vercel-build.mjs";
// @ts-expect-error plain .mjs script without types
import { JavaToolchainError, resolveJava17 } from "../../scripts/java-env.mjs";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "farmbots-runner-scripts-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("pinned Corretto", () => {
  it("pins the 17.0.21.1.2 linux-x64 archive", () => {
    expect(CORRETTO.version).toBe("17.0.21.1.2");
    expect(CORRETTO.url).toBe("https://corretto.aws/downloads/resources/17.0.21.1.2/amazon-corretto-17.0.21.1.2-linux-x64.tar.gz");
    expect(CORRETTO.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepts a file whose sha256 matches", async () => {
    const file = join(dir, "a.bin");
    writeFileSync(file, "hello");
    expect(await sha256File(file)).toBe(sha("hello"));
    expect(await verifySha256(file, sha("hello"))).toBe(sha("hello"));
    expect(await matchesSha256(file, sha("hello"))).toBe(true);
  });

  it("fails loudly on a mismatch and reports false for a missing file", async () => {
    const file = join(dir, "a.bin");
    writeFileSync(file, "tampered");
    await expect(verifySha256(file, sha("hello"))).rejects.toThrow(Sha256MismatchError);
    await expect(verifySha256(file, sha("hello"))).rejects.toThrow(/expected [0-9a-f]{64}, got [0-9a-f]{64}/);
    expect(await matchesSha256(file, sha("hello"))).toBe(false);
    expect(await matchesSha256(join(dir, "missing"), sha("hello"))).toBe(false);
  });
});

describe("snapshot build script", () => {
  it("downloads the pinned archive into tmpfs, verifies it and runs the proven jlink command", () => {
    const script = buildScript();
    expect(script).toContain("mount -t tmpfs");
    expect(script).toContain(CORRETTO.url);
    expect(script).toContain(`echo "${CORRETTO.sha256}  /mnt/jdk/jdk.tgz" | sha256sum -c -`);
    expect(script).toContain(
      "--add-modules java.se,jdk.compiler,jdk.jdi,jdk.jdwp.agent,jdk.zipfs,jdk.unsupported --strip-java-debug-attributes --no-man-pages --no-header-files --generate-cds-archive --output /opt/farmbots-jre",
    );
    expect(script).toContain("ln -sf /opt/farmbots-jre/bin/java /usr/local/bin/java");
    expect(script.indexOf("sha256sum -c")).toBeLessThan(script.indexOf("jlink"));
  });
});

describe("snapshot.json writer", () => {
  const record = (id: string, extra: Record<string, unknown> = {}) =>
    snapshotRecord({ snapshotId: id, createdAt: "2026-12-13T00:00:00.000Z", javaVersion: 'openjdk version "17.0.21.1"', ...extra });

  it("records id, time, corretto pin, modules and java version, plus size when known", () => {
    expect(record("snap_a", { sizeBytes: 310_000_000 })).toEqual({
      snapshotId: "snap_a",
      createdAt: "2026-12-13T00:00:00.000Z",
      corretto: { version: CORRETTO.version, url: CORRETTO.url, sha256: CORRETTO.sha256 },
      jlinkModules: JLINK_MODULES,
      javaVersion: 'openjdk version "17.0.21.1"',
      sizeBytes: 310_000_000,
    });
    expect("sizeBytes" in record("snap_b", { sizeBytes: null })).toBe(false);
  });

  it("creates the file, then refuses to overwrite it without replace", () => {
    const file = join(dir, "runner", "snapshot.json");
    expect(writeSnapshotFile(file, record("snap_a"))).toEqual({ superseded: null });
    expect(JSON.parse(readFileSync(file, "utf8")).snapshotId).toBe("snap_a");
    expect(() => writeSnapshotFile(file, record("snap_b"))).toThrow(SnapshotExistsError);
    expect(() => checkWritable(file, false)).toThrow(/already records snapshot snap_a/);
    expect(JSON.parse(readFileSync(file, "utf8")).snapshotId).toBe("snap_a");
  });

  it("overwrites with replace and names the superseded id", () => {
    const file = join(dir, "snapshot.json");
    writeSnapshotFile(file, record("snap_a"));
    expect(writeSnapshotFile(file, record("snap_b"), { replace: true })).toEqual({ superseded: "snap_a" });
    expect(JSON.parse(readFileSync(file, "utf8")).snapshotId).toBe("snap_b");
  });

  it("treats an unreadable existing file as superseded null under replace", () => {
    const file = join(dir, "snapshot.json");
    writeFileSync(file, "not json");
    expect(checkWritable(file, true)).toEqual({ superseded: null });
    expect(() => checkWritable(file, false)).toThrow(SnapshotExistsError);
  });

  it("parses dotenv text without logging it", () => {
    expect(parseDotenv('# c\nA=1\nexport B="two words"\nC=\'x\'\n')).toEqual({ A: "1", B: "two words", C: "x" });
  });

  it("takes the token from the environment before .env.local, like dotenv", () => {
    writeFileSync(join(dir, ".env.local"), 'VERCEL_OIDC_TOKEN="file-token"\n');
    mkdirSync(join(dir, ".vercel"));
    writeFileSync(join(dir, ".vercel", "project.json"), JSON.stringify({ projectId: "prj_test", orgId: "team_test" }));
    expect(loadCredentials(dir, { VERCEL_OIDC_TOKEN: "env-token" })).toEqual({ token: "env-token", teamId: "team_test", projectId: "prj_test" });
    expect(loadCredentials(dir, {}).token).toBe("file-token");
  });
});

describe("provisionJdk", () => {
  const bytes = Buffer.from("pretend-corretto-archive");
  const pin = { ...CORRETTO, sha256: sha("pretend-corretto-archive") };
  const archiveOf = (cache: string) => join(cache, `corretto-${CORRETTO.version}-linux-x64.tar.gz`);
  const homeOf = (cache: string) => join(cache, `corretto-${CORRETTO.version}`);

  function harness(cache: string, served: Buffer = bytes) {
    const calls = { download: 0, extract: 0 };
    return {
      calls,
      options: {
        cacheDir: cache,
        platform: "linux",
        arch: "x64",
        corretto: pin,
        log: () => {},
        download: async (_url: string, dest: string) => {
          calls.download += 1;
          writeFileSync(dest, served);
        },
        extract: (_archive: string, dest: string) => {
          calls.extract += 1;
          mkdirSync(join(dest, "bin"), { recursive: true });
          writeFileSync(join(dest, "bin", "java"), "");
        },
        majorAt: (h: string) => (existsSync(join(h, "bin", "java")) ? 17 : null),
      },
    };
  }

  it("downloads the pinned url, verifies it, extracts it and returns the JDK home", async () => {
    const cache = join(dir, "cache");
    const { calls, options } = harness(cache);
    expect(await provisionJdk(options)).toBe(homeOf(cache));
    expect(calls).toEqual({ download: 1, extract: 1 });
    expect(existsSync(archiveOf(cache))).toBe(true);
    expect(existsSync(`${archiveOf(cache)}.part`)).toBe(false);
  });

  it("reuses the cached JDK on the next call: no download, no extract", async () => {
    const cache = join(dir, "cache");
    const first = harness(cache);
    await provisionJdk(first.options);
    const second = harness(cache);
    expect(await provisionJdk(second.options)).toBe(homeOf(cache));
    expect(second.calls).toEqual({ download: 0, extract: 0 });
  });

  it("reuses a cached archive whose sha256 still matches and re-extracts without downloading", async () => {
    const cache = join(dir, "cache");
    mkdirSync(cache, { recursive: true });
    writeFileSync(archiveOf(cache), bytes);
    const { calls, options } = harness(cache);
    await provisionJdk(options);
    expect(calls).toEqual({ download: 0, extract: 1 });
  });

  it("discards a cached archive that no longer matches and downloads again", async () => {
    const cache = join(dir, "cache");
    mkdirSync(cache, { recursive: true });
    writeFileSync(archiveOf(cache), "corrupted");
    const { calls, options } = harness(cache);
    await provisionJdk(options);
    expect(calls).toEqual({ download: 1, extract: 1 });
    expect(readFileSync(archiveOf(cache))).toEqual(bytes);
  });

  it("rejects a download whose sha256 is not the pin and leaves no archive behind", async () => {
    const cache = join(dir, "cache");
    const { calls, options } = harness(cache, Buffer.from("something else"));
    await expect(provisionJdk(options)).rejects.toThrow(Sha256MismatchError);
    expect(calls).toEqual({ download: 1, extract: 0 });
    expect(existsSync(archiveOf(cache))).toBe(false);
    expect(existsSync(`${archiveOf(cache)}.part`)).toBe(false);
  });

  it("refuses a platform without a pinned archive", async () => {
    const { options } = harness(join(dir, "cache"));
    await expect(provisionJdk({ ...options, platform: "darwin", arch: "arm64" })).rejects.toThrow(/linux-x64, not darwin-arm64/);
  });

  it("caches under node_modules/.cache/farmbots-jdk", () => {
    expect(JDK_CACHE_DIR).toBe(join("node_modules", ".cache", "farmbots-jdk"));
  });
});

describe("runVercelBuild", () => {
  const calls = () => {
    const spawned: string[] = [];
    const spawn = (_c: string, args: string[], options: { env: Record<string, string> }) => {
      spawned.push(`${args.join(" ")} JAVA_HOME=${options.env.JAVA_HOME}`);
      return { status: 0 };
    };
    return { spawned, spawn };
  };
  const quiet = { log: () => {}, logError: () => {} };

  it("with a JDK 17 present: no provisioning, engine build then app build", async () => {
    const { spawned, spawn } = calls();
    let provisioned = 0;
    const code = await runVercelBuild({
      root: dir,
      env: { PATH: "/usr/bin" },
      resolveJava: () => "/jdk17",
      provision: async () => {
        provisioned += 1;
        return "/never";
      },
      spawn,
      ...quiet,
    });
    expect(code).toBe(0);
    expect(provisioned).toBe(0);
    expect(spawned).toEqual(["run engine:build JAVA_HOME=/jdk17", "run build JAVA_HOME=/jdk17"]);
  });

  it("with no JDK 17: provisions into node_modules/.cache/farmbots-jdk and builds with it", async () => {
    const { spawned, spawn } = calls();
    let cacheDir = "";
    const code = await runVercelBuild({
      root: dir,
      env: {},
      resolveJava: () => {
        throw new JavaToolchainError("Farm Bots needs JDK 17. Tried: nothing");
      },
      provision: async (options: { cacheDir: string }) => {
        cacheDir = options.cacheDir;
        return "/cache/corretto";
      },
      spawn,
      ...quiet,
    });
    expect(code).toBe(0);
    expect(cacheDir).toBe(join(dir, JDK_CACHE_DIR));
    expect(spawned).toEqual(["run engine:build JAVA_HOME=/cache/corretto", "run build JAVA_HOME=/cache/corretto"]);
  });

  it("stops at a failed engine build, names the step and does not run the app build", async () => {
    const errors: string[] = [];
    const spawned: string[] = [];
    const code = await runVercelBuild({
      root: dir,
      env: {},
      resolveJava: () => "/jdk17",
      spawn: (_c: string, args: string[]) => {
        spawned.push(args[1] as string);
        return { status: 2 };
      },
      log: () => {},
      logError: (line: string) => errors.push(line),
    });
    expect(code).toBe(2);
    expect(spawned).toEqual(["engine:build"]);
    expect(errors).toEqual(['vercel-build: step "npm run engine:build" failed: exit 2']);
  });

  it("names the jdk step when provisioning fails (for example a sha256 mismatch)", async () => {
    const errors: string[] = [];
    const code = await runVercelBuild({
      root: dir,
      env: {},
      resolveJava: () => {
        throw new JavaToolchainError("needs JDK 17");
      },
      provision: async () => {
        throw new Sha256MismatchError("x.tar.gz", "a", "b");
      },
      spawn: () => {
        throw new Error("must not spawn");
      },
      log: () => {},
      logError: (line: string) => errors.push(line),
    });
    expect(code).toBe(1);
    expect(errors[0]).toMatch(/^vercel-build: step "jdk" failed: sha256 mismatch/);
  });
});

describe("java-env on Linux", () => {
  it("accepts a JAVA_HOME that is a JDK 17 without any java_home helper", () => {
    const home = resolveJava17({
      env: { JAVA_HOME: "/usr/lib/jvm/corretto-17" },
      findMacHome: () => {
        throw new Error("java_home must not be called when JAVA_HOME is a JDK 17");
      },
      majorAt: (h: string) => (h === "/usr/lib/jvm/corretto-17" ? 17 : null),
    });
    expect(home).toBe("/usr/lib/jvm/corretto-17");
  });

  it("fails with a named error when there is no JDK 17 and no macOS helper", () => {
    expect(() => resolveJava17({ env: {}, findMacHome: () => null, majorAt: () => null })).toThrow(JavaToolchainError);
  });
});
