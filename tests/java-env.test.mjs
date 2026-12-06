// @vitest-environment node
import { delimiter, join } from "node:path";
import { describe, expect, it } from "vitest";
import { JavaToolchainError, parseJavaMajor, pinnedEnv, resolveJava17 } from "../scripts/java-env.mjs";

describe("parseJavaMajor", () => {
  it.each([
    ['openjdk version "17.0.21.1" 2026-11-17 LTS', 17],
    ['java version "1.8.0_392"', 8],
    ['openjdk version "21" 2023-09-19', 21],
    ["command not found", null],
  ])("reads the major version from %j", (text, expected) => {
    expect(parseJavaMajor(text)).toBe(expected);
  });
});

describe("resolveJava17", () => {
  it("uses JAVA_HOME when it is a JDK 17", () => {
    const home = resolveJava17({ env: { JAVA_HOME: "/jdk17" }, findMacHome: () => null, majorAt: () => 17 });
    expect(home).toBe("/jdk17");
  });

  it("skips a non-17 JAVA_HOME and falls back to java_home -v 17", () => {
    const majors = { "/jdk21": 21, "/corretto17": 17 };
    const home = resolveJava17({
      env: { JAVA_HOME: "/jdk21" },
      findMacHome: () => "/corretto17",
      majorAt: (javaHome) => majors[javaHome] ?? null,
    });
    expect(home).toBe("/corretto17");
  });

  it("throws a named error that lists what was tried when no JDK 17 exists", () => {
    const attempt = () =>
      resolveJava17({ env: { JAVA_HOME: "/jdk21" }, findMacHome: () => null, majorAt: () => 21 });
    expect(attempt).toThrow(JavaToolchainError);
    expect(attempt).toThrow(/needs JDK 17.*JAVA_HOME=\/jdk21 \(Java 21\).*no JDK 17 found/);
  });
});

describe("pinnedEnv", () => {
  it("puts the JDK bin first on PATH without mutating the input env", () => {
    const base = Object.freeze({ PATH: "/usr/bin", HOME: "/home/player" });
    const env = pinnedEnv("/jdk17", base);
    expect(env.JAVA_HOME).toBe("/jdk17");
    expect(env.PATH.split(delimiter)[0]).toBe(join("/jdk17", "bin"));
    expect(env.HOME).toBe("/home/player");
    expect(base.PATH).toBe("/usr/bin");
  });
});
