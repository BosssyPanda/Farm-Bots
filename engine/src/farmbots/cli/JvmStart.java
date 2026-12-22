package farmbots.cli;

import java.lang.management.ManagementFactory;

/**
 * How long this JVM has been up. The mode's deadline counts from the JVM's start, but it never strikes before the
 * player's code has started (EngineCommand: the marker), so a slow JVM boot costs the player nothing beyond the
 * deadline's own later bound. Tests inject their own uptime.
 */
@FunctionalInterface
public interface JvmStart {
    /**
     * The JVM's own uptime (RuntimeMXBean): milliseconds on a monotonic clock since the VM was created.
     * Not ProcessHandle's start instant: on Linux that comes from the whole-second boot time in /proc/stat,
     * so the deadline could fire up to 1 s early.
     */
    JvmStart RUNTIME = () -> ManagementFactory.getRuntimeMXBean().getUptime();

    /** Milliseconds since this JVM started. */
    long uptimeMillis();
}
