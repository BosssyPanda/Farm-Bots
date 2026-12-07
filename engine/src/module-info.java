/**
 * The Farm Bots engine. Only {@code farmbots.api} is exported, so player code compiled against
 * this module cannot reach engine internals (AGENTS.md §5.3, sealed module). java.compiler and
 * jdk.compiler serve the in-process player compile (farmbots.verify.PlayerCompiler); java.management
 * gives the JVM's uptime, which anchors the run deadline (farmbots.cli.JvmStart).
 */
module farmbots {
    exports farmbots.api;
    requires java.compiler;
    requires java.management;
    requires jdk.compiler;
}
