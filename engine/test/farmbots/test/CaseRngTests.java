package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.harness.CaseRng;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * CaseRng (M1 step 4): SplitMix64 against known answers. The raw stream's values come from the reference
 * C implementation (Vigna, splitmix64.c); the derived values (forCase, nextInt, nextBoolean, shuffle) come
 * from an independent BigInt implementation of the same spec, written outside the engine.
 */
final class CaseRngTests {
    private CaseRngTests() {
    }

    private static long[] draws(CaseRng rng, int count) {
        long[] values = new long[count];
        for (int i = 0; i < count; i++) {
            values[i] = rng.nextLong();
        }
        return values;
    }

    static void register(TestKit kit) {
        kit.test("caserng: the raw stream matches reference SplitMix64 for seeds 0, 1, 1234567, 2^64-1 and 2^63", () -> {
            equal(Arrays.toString(new long[] {0xe220a8397b1dcdafL, 0x6e789e6aa1b965f4L, 0x06c45d188009454fL, 0xf88bb8a8724c81ecL, 0x1b39896a51a8749bL}),
                    Arrays.toString(draws(CaseRng.fromState(0L), 5)), "seed 0");
            equal(Arrays.toString(new long[] {0x910a2dec89025cc1L, 0xbeeb8da1658eec67L, 0xf893a2eefb32555eL, 0x71c18690ee42c90bL, 0x71bb54d8d101b5b9L}),
                    Arrays.toString(draws(CaseRng.fromState(1L), 5)), "seed 1");
            equal(Arrays.toString(new long[] {6457827717110365317L, 3203168211198807973L, 0x883ebce5a3f27c77L, 4593380528125082431L, 0xe3b8346708cb5ecdL}),
                    Arrays.toString(draws(CaseRng.fromState(1234567L), 5)), "seed 1234567");
            equal(Arrays.toString(new long[] {0xe4d971771b652c20L, 0xe99ff867dbf682c9L, 0x382ff84cb27281e9L, 0x6d1db36ccba982d2L, 0xb4a0472e578069aeL}),
                    Arrays.toString(draws(CaseRng.fromState(-1L), 5)), "seed 2^64-1");
            equal(Arrays.toString(new long[] {0x481ec0a212a9f3dbL, 0xc46fa638a6309012L, 0x61a685ffc80a8140L, 0x592e268383e356f9L, 0x0c8881ee746884d3L}),
                    Arrays.toString(draws(CaseRng.fromState(Long.MIN_VALUE), 5)), "seed 2^63");
        });

        kit.test("caserng: forCase(runSeed, objectiveId, caseIndex) matches the independent implementation", () -> {
            equal(Arrays.toString(new long[] {-7626173761743908113L, 6922746931127128465L, -16038625616240556L}),
                    Arrays.toString(draws(CaseRng.forCase(0L, "fixture-shelf-sort", 0), 3)), "seed 0, shelf sort, case 0");
            equal(Arrays.toString(new long[] {-4347299285199692549L, -6064905198227727145L, -2329336188727245164L}),
                    Arrays.toString(draws(CaseRng.forCase(1234567L, "fixture-ledger-search", 3), 3)), "seed 1234567, ledger search, case 3");
            equal(Arrays.toString(new long[] {1978981820924365536L, 8152122714401359269L, 4745904863072666889L}),
                    Arrays.toString(draws(CaseRng.forCase(9007199254740991L, "a", 39), 3)), "the largest JSON-safe seed, case 39");
            equal(Arrays.toString(new long[] {-1769308640985116169L, 4058431096730421712L, -1945280592460952918L}),
                    Arrays.toString(draws(CaseRng.forCase(-1L, "fixture-shelf-sort", 0), 3)), "seed -1");
        });

        kit.test("caserng: nextInt(bound), nextInt(lo, hi), nextBoolean and shuffle match the independent implementation", () -> {
            CaseRng digits = CaseRng.forCase(42L, "fixture-shelf-sort", 0);
            List<Integer> tens = new ArrayList<>();
            for (int i = 0; i < 12; i++) {
                tens.add(digits.nextInt(10));
            }
            equal(List.of(2, 8, 5, 0, 1, 3, 4, 9, 2, 7, 8, 8), tens, "nextInt(10)");
            // About a third of the draws below 2^32 / 3 + 1 are rejected and redrawn: the unbiased path runs.
            CaseRng large = CaseRng.forCase(42L, "fixture-shelf-sort", 1);
            List<Integer> thirds = new ArrayList<>();
            for (int i = 0; i < 8; i++) {
                thirds.add(large.nextInt(1431655766));
            }
            equal(List.of(936290013, 335157716, 446100896, 1427361353, 830144752, 1071587130, 993111745, 1307895604), thirds, "nextInt(1431655766)");
            CaseRng range = CaseRng.forCase(42L, "fixture-shelf-sort", 2);
            List<Integer> ranged = new ArrayList<>();
            for (int i = 0; i < 10; i++) {
                ranged.add(range.nextInt(-5, 5));
            }
            equal(List.of(-2, 3, -3, -5, 3, -4, 0, -5, -4, 2), ranged, "nextInt(-5, 5)");
            CaseRng wide = CaseRng.forCase(42L, "fixture-shelf-sort", 3);
            List<Integer> wides = new ArrayList<>();
            for (int i = 0; i < 4; i++) {
                wides.add(wide.nextInt(Integer.MIN_VALUE, Integer.MAX_VALUE));
            }
            equal(List.of(-185775347, 1917747256, -16050824, 585892064), wides, "nextInt(MIN_VALUE, MAX_VALUE)");
            CaseRng coins = CaseRng.forCase(42L, "fixture-shelf-sort", 4);
            List<Boolean> flips = new ArrayList<>();
            for (int i = 0; i < 12; i++) {
                flips.add(coins.nextBoolean());
            }
            equal(List.of(false, true, true, true, false, true, true, true, false, false, false, false), flips, "nextBoolean");
            int[] order = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9};
            int[] shuffled = CaseRng.forCase(42L, "fixture-shelf-sort", 5).shuffle(order);
            equal("[9, 8, 5, 6, 4, 7, 1, 2, 3, 0]", Arrays.toString(shuffled), "shuffle(int[])");
            equal("[0, 1, 2, 3, 4, 5, 6, 7, 8, 9]", Arrays.toString(order), "shuffle returns a copy and leaves its input alone");
            List<String> names = List.of("0", "1", "2", "3", "4", "5", "6", "7", "8", "9");
            equal(List.of("9", "8", "5", "6", "4", "7", "1", "2", "3", "0"), CaseRng.forCase(42L, "fixture-shelf-sort", 5).shuffle(names),
                    "shuffle(List) draws the same permutation");
            thrown(UnsupportedOperationException.class, () -> CaseRng.forCase(1L, "a", 0).shuffle(names).add("10"));
        });

        kit.test("caserng: a case's stream depends on the seed, the objective and the case index, and on nothing else", () -> {
            Set<Long> firsts = new HashSet<>();
            for (long seed : new long[] {0L, 1L, 2L, 9007199254740991L}) {
                for (String id : List.of("a", "b", "fixture-shelf-sort")) {
                    for (int index = 0; index < 40; index++) {
                        firsts.add(CaseRng.forCase(seed, id, index).nextLong());
                    }
                }
            }
            equal(4 * 3 * 40, firsts.size(), "distinct first draws across seeds, objectives and cases");
            equal(CaseRng.forCase(7L, "a", 3).nextLong(), CaseRng.forCase(7L, "a", 3).nextLong(), "the same inputs give the same stream");
        });

        kit.test("caserng: small bounds and edge ranges stay inside their limits", () -> {
            CaseRng rng = CaseRng.forCase(3L, "edges", 0);
            for (int i = 0; i < 1_000; i++) {
                equal(0, rng.nextInt(1), "nextInt(1)");
                int value = rng.nextInt(7);
                check(value >= 0 && value < 7, "nextInt(7) in [0, 7): " + value);
                int ranged = rng.nextInt(-3, -1);
                check(ranged == -3 || ranged == -2, "nextInt(-3, -1) in [-3, -1): " + ranged);
                int big = rng.nextInt(Integer.MAX_VALUE);
                check(big >= 0, "nextInt(MAX_VALUE) is not negative: " + big);
                check(rng.nextInt(Integer.MIN_VALUE, 0) < 0, "nextInt(MIN_VALUE, 0) is negative");
            }
            equal(0, rng.shuffle(new int[0]).length, "shuffling nothing");
            equal(List.of(), rng.shuffle(List.of()), "shuffling an empty list");
        });

        kit.test("caserng: bad arguments are refused with plain messages", () -> {
            CaseRng rng = CaseRng.forCase(1L, "a", 0);
            check(thrown(IllegalArgumentException.class, () -> rng.nextInt(0)).getMessage().contains("0"), "nextInt(0)");
            thrown(IllegalArgumentException.class, () -> rng.nextInt(-4));
            check(thrown(IllegalArgumentException.class, () -> rng.nextInt(5, 5)).getMessage().contains("5"), "nextInt(5, 5)");
            thrown(IllegalArgumentException.class, () -> rng.nextInt(6, 5));
            thrown(IllegalArgumentException.class, () -> CaseRng.forCase(1L, "a", -1));
            thrown(NullPointerException.class, () -> CaseRng.forCase(1L, null, 0));
            thrown(NullPointerException.class, () -> rng.shuffle((int[]) null));
            thrown(NullPointerException.class, () -> rng.shuffle((List<String>) null));
        });
    }
}
