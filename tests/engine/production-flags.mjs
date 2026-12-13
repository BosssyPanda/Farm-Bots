// Shared by the engine tests that start the real farmbots.jar the way the sandbox starts it
// (engine-run.test.mjs, gate-corpus.test.mjs). engine-run.test.mjs keeps PRODUCTION_FLAGS equal to the
// java command in AGENTS.md §5.2 step 3.
import { resolveJava17 } from "../../scripts/java-env.mjs";

/** The sandbox's run flags (AGENTS.md §5.2 step 3). */
export const PRODUCTION_FLAGS = [
  "-XX:+UseSerialGC",
  "-XX:TieredStopAtLevel=1",
  "-Xmx384m",
  "-XX:+ExitOnOutOfMemoryError",
  "-XX:+DisplayVMOutputToStderr",
];

/**
 * The one line run mode writes to stderr just before player code starts (review outcome A4). A runner
 * maps exit 3 (-XX:+ExitOnOutOfMemoryError) without this line to compile_error (javac ran out of memory
 * on the player's source) and exit 3 after it to memory_limit.
 */
export const PLAYER_CODE_MARKER_LINE = "farmbots-marker: player code starts\n";

/** True when scripts/java-env.mjs resolves a JDK 17 on this machine. */
export function jdk17Available() {
  try {
    resolveJava17();
    return true;
  } catch {
    return false;
  }
}
