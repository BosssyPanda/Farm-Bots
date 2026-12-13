package farmbots.harness;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;

/**
 * The random numbers a hidden case is built from: SplitMix64 (Steele, Lea and Flood 2014; Vigna's reference
 * splitmix64.c), so every value follows from the run's seed and nothing else (AGENTS.md §5.3, blueprint
 * "Harness (step 4)"). Not thread-safe: one case's generator, used on one thread.
 *
 * <p>{@link #forCase} gives every case its own stream, derived from the run seed, the objective's id
 * (FNV-1a 64 over its UTF-8 bytes) and the case's index, each stage passed through SplitMix64's mixer.
 * So a case does not depend on how many values another case drew, and the same three inputs give the same
 * case in any JVM. The stream itself is plain SplitMix64: {@code state += 0x9E3779B97F4A7C15}, then mix.
 */
public final class CaseRng {
    private static final long GOLDEN_GAMMA = 0x9E3779B97F4A7C15L;
    private static final long MIX_1 = 0xBF58476D1CE4E5B9L;
    private static final long MIX_2 = 0x94D049BB133111EBL;
    private static final long FNV_OFFSET = 0xCBF29CE484222325L;
    private static final long FNV_PRIME = 0x100000001B3L;
    private static final int BYTE_MASK = 0xFF;
    private static final long LOW_32 = 0xFFFFFFFFL;
    private static final long TWO_TO_32 = 1L << 32;

    private long state;

    private CaseRng(long state) {
        this.state = state;
    }

    /** The plain SplitMix64 stream from this state: its values match the reference implementation seeded with it. */
    public static CaseRng fromState(long state) {
        return new CaseRng(state);
    }

    /**
     * The stream of case caseIndex of the objective in the run with this seed. Any long is a valid seed
     * (verdicts carry seeds up to 2^53 - 1, which JSON numbers hold exactly).
     */
    public static CaseRng forCase(long runSeed, String objectiveId, int caseIndex) {
        Objects.requireNonNull(objectiveId, "objectiveId");
        if (caseIndex < 0) {
            throw new IllegalArgumentException("a case index is never negative, got " + caseIndex);
        }
        long seeded = mix(runSeed + GOLDEN_GAMMA);
        long objective = mix(seeded ^ fnv1a64(objectiveId));
        return new CaseRng(mix(objective + (caseIndex + 1L) * GOLDEN_GAMMA));
    }

    /** The next 64 random bits. */
    public long nextLong() {
        state += GOLDEN_GAMMA;
        return mix(state);
    }

    /**
     * A uniform int in [0, bound), without bias: Lemire's multiply-and-shift on the top 32 bits, redrawing the
     * few values that would favour small results.
     */
    public int nextInt(int bound) {
        if (bound <= 0) {
            throw new IllegalArgumentException("nextInt needs a positive bound, got " + bound);
        }
        long product = (nextLong() >>> 32) * bound;
        long low = product & LOW_32;
        if (low < bound) {
            long threshold = (TWO_TO_32 - bound) % bound;
            while (low < threshold) {
                product = (nextLong() >>> 32) * bound;
                low = product & LOW_32;
            }
        }
        return (int) (product >>> 32);
    }

    /** A uniform int in [lo, hi): hi is excluded, as in java.util.random.RandomGenerator. */
    public int nextInt(int lo, int hi) {
        if (hi <= lo) {
            throw new IllegalArgumentException("nextInt(lo, hi) needs lo < hi, got " + lo + " and " + hi);
        }
        long range = (long) hi - lo;
        if (range <= Integer.MAX_VALUE) {
            return lo + nextInt((int) range);
        }
        while (true) {
            int candidate = (int) (nextLong() >>> 32);
            if (candidate >= lo && candidate < hi) {
                return candidate;
            }
        }
    }

    /** true or false, each with probability 1/2 (the top bit). */
    public boolean nextBoolean() {
        return nextLong() < 0;
    }

    /** A shuffled copy of values (Fisher-Yates, from the last position down); values itself is left alone. */
    public int[] shuffle(int[] values) {
        int[] copy = values.clone();
        for (int i = copy.length - 1; i > 0; i--) {
            int j = nextInt(i + 1);
            int held = copy[i];
            copy[i] = copy[j];
            copy[j] = held;
        }
        return copy;
    }

    /** A shuffled, unmodifiable copy of items, drawn exactly as {@link #shuffle(int[])} would draw it. */
    public <T> List<T> shuffle(List<T> items) {
        List<T> copy = new ArrayList<>(items);
        for (int i = copy.size() - 1; i > 0; i--) {
            Collections.swap(copy, i, nextInt(i + 1));
        }
        return Collections.unmodifiableList(copy);
    }

    /** SplitMix64's output function (Stafford's Mix13 variant). */
    private static long mix(long value) {
        long z = (value ^ (value >>> 30)) * MIX_1;
        z = (z ^ (z >>> 27)) * MIX_2;
        return z ^ (z >>> 31);
    }

    /** FNV-1a, 64 bits, over the UTF-8 bytes of text. */
    private static long fnv1a64(String text) {
        long hash = FNV_OFFSET;
        for (byte b : text.getBytes(StandardCharsets.UTF_8)) {
            hash ^= b & BYTE_MASK;
            hash *= FNV_PRIME;
        }
        return hash;
    }
}
