// The one pinned JDK: Amazon Corretto 17.0.21.1.2 (build 17.0.21.1+2-LTS), the same build the local dev JDK
// uses. Both the sandbox snapshot (scripts/runner/snapshot.mjs) and the Vercel build image
// (scripts/runner/vercel-build.mjs) download exactly this archive and refuse anything whose sha256 differs.
// Pinned sha256 verified by spike S1's build on 2026-12-06 (spikes/s1-sandbox/build-jlink-attempt2.log).
// Refresh deliberately: change all three fields together, from a verified download.

import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

export const CORRETTO = Object.freeze({
  version: "17.0.21.1.2",
  url: "https://corretto.aws/downloads/resources/17.0.21.1.2/amazon-corretto-17.0.21.1.2-linux-x64.tar.gz",
  sha256: "d8a350b5988f58e6186ddc1db584af170e9d56862816d4a578e9570d85307e2c",
  platform: "linux",
  arch: "x64",
});

export class Sha256MismatchError extends Error {
  constructor(file, expected, actual) {
    super(`sha256 mismatch for ${file}: expected ${expected}, got ${actual}. The file is not the pinned Corretto ${CORRETTO.version} archive; refusing to use it.`);
    this.name = "Sha256MismatchError";
    this.expected = expected;
    this.actual = actual;
  }
}

/** Lowercase hex sha256 of a file, read as a stream (the archive is about 200 MB, never held in memory). */
export async function sha256File(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

/** Resolves with the digest when the file matches `expected`; throws Sha256MismatchError otherwise. */
export async function verifySha256(file, expected = CORRETTO.sha256) {
  const actual = await sha256File(file);
  if (actual !== expected.toLowerCase()) throw new Sha256MismatchError(file, expected, actual);
  return actual;
}

/** Whether the file exists and matches; never throws on a mismatch or a missing file. */
export async function matchesSha256(file, expected = CORRETTO.sha256) {
  try {
    await verifySha256(file, expected);
    return true;
  } catch (error) {
    if (error instanceof Sha256MismatchError || error?.code === "ENOENT") return false;
    throw error;
  }
}
