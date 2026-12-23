package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Clock;
import farmbots.core.Watchdog;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/** Watchdog: the cooperative expiry at the deadline, then the grace action (blueprint D2). */
final class WatchdogTests {
    private static final long MILLI = 1_000_000L;

    private WatchdogTests() {
    }

    static void register(TestKit kit) {
        kit.test("watchdog: expires at the deadline, then runs the grace action once", () -> {
            long start = System.nanoTime();
            AtomicLong expiredAt = new AtomicLong();
            AtomicLong graceAt = new AtomicLong();
            AtomicInteger graceRuns = new AtomicInteger();
            CountDownLatch grace = new CountDownLatch(1);
            Watchdog dog = Watchdog.start(Clock.SYSTEM, start + 100 * MILLI, start + 200 * MILLI,
                    () -> expiredAt.set(System.nanoTime()), () -> {
                        graceAt.set(System.nanoTime());
                        graceRuns.incrementAndGet();
                        grace.countDown();
                    });
            check(grace.await(5, TimeUnit.SECONDS), "the grace action ran");
            check(dog.awaitDone(1_000), "the watchdog thread ended");
            check(expiredAt.get() - start >= 100 * MILLI, "expired after the deadline");
            check(graceAt.get() - start >= 200 * MILLI, "grace after deadline + grace");
            check(expiredAt.get() <= graceAt.get(), "expiry before grace");
            equal(1, graceRuns.get(), "grace runs");
        });

        kit.test("watchdog: cancel before the deadline runs neither action", () -> {
            long start = System.nanoTime();
            AtomicInteger actions = new AtomicInteger();
            Watchdog dog = Watchdog.start(Clock.SYSTEM, start + 300 * MILLI, start + 400 * MILLI,
                    actions::incrementAndGet, actions::incrementAndGet);
            dog.cancel();
            check(dog.awaitDone(1_000), "the watchdog thread ended");
            equal(0, actions.get(), "actions");
        });

        kit.test("watchdog: at the deadline it asks what is left; the deadline moves by that much until nothing is", () -> {
            long start = System.nanoTime();
            AtomicInteger asked = new AtomicInteger();
            AtomicLong expiredAt = new AtomicLong();
            CountDownLatch grace = new CountDownLatch(1);
            Watchdog dog = Watchdog.start(Clock.SYSTEM, start + 20 * MILLI, start + 30 * MILLI, () -> asked.incrementAndGet() < 3 ? 40 * MILLI : 0,
                    () -> expiredAt.set(System.nanoTime()), grace::countDown);
            check(grace.await(5, TimeUnit.SECONDS), "the grace action ran");
            check(dog.awaitDone(1_000), "the watchdog thread ended");
            equal(3, asked.get(), "asked at each deadline");
            check(expiredAt.get() - start >= 100 * MILLI, "expired after 20 + 40 + 40 ms");
        });

        kit.test("watchdog: follows the injected clock, not the wall clock", () -> {
            AtomicLong now = new AtomicLong(0);
            CountDownLatch expired = new CountDownLatch(1);
            CountDownLatch grace = new CountDownLatch(1);
            Watchdog dog = Watchdog.start(now::get, 1_000, 2_000, expired::countDown, grace::countDown);
            check(!expired.await(50, TimeUnit.MILLISECONDS), "nothing happens while the clock stands still");
            now.set(1_500);
            check(expired.await(5, TimeUnit.SECONDS), "expired once the clock passed the deadline");
            check(grace.getCount() == 1, "grace waits for its own time");
            now.set(2_000);
            check(grace.await(5, TimeUnit.SECONDS), "grace ran once the clock reached it");
            check(dog.awaitDone(1_000), "the watchdog thread ended");
        });

        kit.test("watchdog: runs on a daemon thread", () -> {
            long start = System.nanoTime();
            Watchdog dog = Watchdog.start(Clock.SYSTEM, start + 10_000 * MILLI, start + 20_000 * MILLI, () -> { }, () -> { });
            check(dog.isDaemon(), "daemon");
            dog.cancel();
            check(dog.awaitDone(1_000), "the watchdog thread ended");
        });
    }
}
