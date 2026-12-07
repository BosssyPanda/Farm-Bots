package farmbots.core;

/** A monotonic nanosecond clock; tests inject their own. */
@FunctionalInterface
public interface Clock {
    /** The JVM's monotonic clock. */
    Clock SYSTEM = System::nanoTime;

    long nanoTime();
}
