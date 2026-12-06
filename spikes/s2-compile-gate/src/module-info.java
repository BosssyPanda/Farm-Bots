/**
 * Spike S2 harness: compiles, gates, defines and runs player code in-process against the farmbots
 * module. java.management is used only to read the JVM start time after the timed phases.
 */
module s2spike {
    requires farmbots;
    requires java.management;
    requires jdk.compiler;
}
