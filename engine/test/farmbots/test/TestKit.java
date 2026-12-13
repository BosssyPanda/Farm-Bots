package farmbots.test;

import java.util.Objects;

/** A minimal test runner (no JUnit): prints one PASS or FAIL line per test; AllTests exits 1 on any FAIL. */
public final class TestKit {
    /** A test body; anything it throws fails the test. */
    @FunctionalInterface
    public interface Body {
        void run() throws Throwable;
    }

    private int passed;
    private int failed;

    public void test(String name, Body body) {
        try {
            body.run();
            passed++;
            System.out.println("PASS " + name);
        } catch (Throwable t) {
            failed++;
            System.out.println("FAIL " + name + ": " + t);
            t.printStackTrace(System.out);
        }
    }

    public int passed() {
        return passed;
    }

    public int failed() {
        return failed;
    }

    public static void check(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }

    public static void equal(Object expected, Object actual, String what) {
        if (!Objects.equals(expected, actual)) {
            throw new AssertionError(what + ": expected <" + expected + "> but was <" + actual + ">");
        }
    }

    /** Runs the body and returns what it threw, which must be a {@code type}. */
    public static <T extends Throwable> T thrown(Class<T> type, Body body) {
        try {
            body.run();
        } catch (Throwable t) {
            if (type.isInstance(t)) {
                return type.cast(t);
            }
            throw new AssertionError("expected " + type.getSimpleName() + " but got " + t, t);
        }
        throw new AssertionError("expected " + type.getSimpleName() + " but nothing was thrown");
    }
}
