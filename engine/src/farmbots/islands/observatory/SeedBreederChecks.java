package farmbots.islands.observatory;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.Arrays;
import java.util.List;

/**
 * seed-breeder (Observatory, IB A4.3.7 genetic algorithms): a seed is an int[] of 0s and 1s, 4 to 8 genes. The
 * player's Strategy declares {@code int fitness(int[] genes, int[] target)} (positions that match),
 * {@code int[] crossover(int[] mum, int[] dad, int cut)} (mum before cut, dad from cut on),
 * {@code int[] mutate(int[] genes, int position)} (a copy with one gene flipped) and
 * {@code int fittest(int[][] population, int[] target)} (the index of the best seed, the lowest on a tie; 2 to 5
 * seeds). The harness calls each method itself (wrapper none). Case i calls METHODS.get(i % 4) in the order
 * fitness, crossover, mutate, fittest; round = i / 4 (6 rounds each). Each check judges only its own method's
 * cases and reads the arguments as the harness passed them. mutate and crossover also fail when the method changed an array it was given.
 *
 * <p>Pinned rounds, the same shape on every seed. fitness: 0 genes equal to the target (the answer is the
 * length); 1 every gene opposite (0). crossover: 0 cut 0; 1 cut equal to the length; 2 mum all 1s, dad all 0s and
 * a cut in the middle. mutate: 0 position 0; 1 the last position. fittest: 0 the first seed equals the target;
 * 1 two seeds equal the target and tie for best (the lower index wins, no other seed equals the target); 2 the
 * last seed equals the target and no other does. The other rounds are random.
 */
public final class SeedBreederChecks implements ObjectiveChecks {
    private static final String FITNESS = "fitness";
    private static final String CROSSOVER = "crossover";
    private static final String MUTATE = "mutate";
    private static final String FITTEST = "fittest";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(FITNESS, CROSSOVER, MUTATE, FITTEST);
    private static final int FEWEST_GENES = 4;
    private static final int MOST_GENES = 8;
    private static final int FEWEST_SEEDS = 2;
    private static final int MOST_SEEDS = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(FITNESS)) {
            return fitnessCase(rng, round);
        }
        if (method.equals(CROSSOVER)) {
            return crossoverCase(rng, round);
        }
        if (method.equals(MUTATE)) {
            return mutateCase(rng, round);
        }
        return fittestCase(rng, round);
    }

    private static int[] bits(CaseRng rng, int length) {
        int[] genes = new int[length];
        for (int i = 0; i < length; i++) {
            genes[i] = rng.nextInt(2);
        }
        return genes;
    }

    private static int[] filled(int length, int value) {
        int[] genes = new int[length];
        for (int i = 0; i < length; i++) {
            genes[i] = value;
        }
        return genes;
    }

    /** Random genes that do not equal target everywhere. */
    private static int[] notTarget(CaseRng rng, int[] target) {
        int[] genes = bits(rng, target.length);
        if (fitnessReference(genes, target) == target.length) {
            genes[0] = 1 - genes[0];
        }
        return genes;
    }

    private static Case fitnessCase(CaseRng rng, int round) {
        int length = rng.nextInt(FEWEST_GENES, MOST_GENES + 1);
        int[] target = bits(rng, length);
        int[] genes = bits(rng, length);
        if (round == 0) {
            genes = Arrays.copyOf(target, length);
        } else if (round == 1) {
            for (int i = 0; i < length; i++) {
                genes[i] = 1 - target[i];
            }
        }
        return new Case("the genes " + Values.list(genes) + " and target " + Values.list(target), Plot.of(1, 1),
                Call.method(FITNESS, Call.of(genes), Call.of(target)));
    }

    private static Case crossoverCase(CaseRng rng, int round) {
        int length = rng.nextInt(FEWEST_GENES, MOST_GENES + 1);
        int[] mum = bits(rng, length);
        int[] dad = bits(rng, length);
        int cut = rng.nextInt(length + 1);
        if (round == 0) {
            cut = 0;
        } else if (round == 1) {
            cut = length;
        } else if (round == 2) {
            mum = filled(length, 1);
            dad = filled(length, 0);
            cut = rng.nextInt(1, length);
        }
        return new Case("the mum " + Values.list(mum) + ", dad " + Values.list(dad) + " and cut " + cut, Plot.of(1, 1),
                Call.method(CROSSOVER, Call.of(mum), Call.of(dad), Call.of(cut)));
    }

    private static Case mutateCase(CaseRng rng, int round) {
        int length = rng.nextInt(FEWEST_GENES, MOST_GENES + 1);
        int[] genes = bits(rng, length);
        int position = rng.nextInt(length);
        if (round == 0) {
            position = 0;
        } else if (round == 1) {
            position = length - 1;
        }
        return new Case("the genes " + Values.list(genes) + " and position " + position, Plot.of(1, 1),
                Call.method(MUTATE, Call.of(genes), Call.of(position)));
    }

    private static Case fittestCase(CaseRng rng, int round) {
        int length = rng.nextInt(FEWEST_GENES, MOST_GENES + 1);
        int[] target = bits(rng, length);
        int count = rng.nextInt(FEWEST_SEEDS, MOST_SEEDS + 1);
        int[][] population = new int[count][];
        for (int i = 0; i < count; i++) {
            population[i] = bits(rng, length);
        }
        if (round == 0) {
            population[0] = Arrays.copyOf(target, length);
        } else if (round == 1) {
            int first = rng.nextInt(count - 1);
            int second = rng.nextInt(first + 1, count);
            for (int i = 0; i < count; i++) {
                population[i] = notTarget(rng, target);
            }
            population[first] = Arrays.copyOf(target, length);
            population[second] = Arrays.copyOf(target, length);
        } else if (round == 2) {
            for (int i = 0; i < count; i++) {
                population[i] = notTarget(rng, target);
            }
            population[count - 1] = Arrays.copyOf(target, length);
        }
        return new Case("the seeds " + Values.grid(population) + " and target " + Values.list(target), Plot.of(1, 1),
                Call.method(FITTEST, Call.of(population), Call.of(target)));
    }

    private static int fitnessReference(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length && i < target.length; i++) {
            if (genes[i] == target[i]) {
                same++;
            }
        }
        return same;
    }

    private static int[] crossoverReference(int[] mum, int[] dad, int cut) {
        int[] child = new int[mum.length];
        for (int i = 0; i < child.length; i++) {
            child[i] = i < cut ? mum[i] : dad[i];
        }
        return child;
    }

    private static int[] mutateReference(int[] genes, int position) {
        int[] copy = Arrays.copyOf(genes, genes.length);
        copy[position] = 1 - copy[position];
        return copy;
    }

    private static int fittestReference(int[][] population, int[] target) {
        int best = 0;
        for (int i = 1; i < population.length; i++) {
            if (fitnessReference(population[i], target) > fitnessReference(population[best], target)) {
                best = i;
            }
        }
        return best;
    }

    /** The briefing's example: 4 genes, 2 of them match the target. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] genes = {1, 0, 1, 1};
        int[] target = {1, 1, 1, 0};
        return new Case("the genes " + Values.list(genes) + " and target " + Values.list(target), Plot.of(1, 1),
                Call.method(FITNESS, Call.of(genes), Call.of(target)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("fitness-right", "Wrong fitness", SeedBreederChecks::fitnessRight),
                new Check("crossover-right", "Wrong child", SeedBreederChecks::crossoverRight),
                new Check("mutate-right", "Wrong mutated seed", SeedBreederChecks::mutateRight),
                new Check("fittest-right", "Wrong fittest seed", SeedBreederChecks::fittestRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** A plain sentence when got is not exactly want, or null when it is. why explains the rule. */
    private static String arrayProblem(String method, int[] got, int[] want, String why) {
        if (got == null) {
            return "your " + method + " method returned null; return a new array of " + want.length + " genes: " + why;
        }
        if (got.length != want.length) {
            return "your " + method + " method returned " + Values.list(got) + " with " + got.length
                    + " genes; the right answer is " + Values.list(want) + " with " + want.length + " genes: " + why;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                return "your " + method + " method returned " + Values.list(got) + "; the right answer is "
                        + Values.list(want) + ": the gene at index " + i + " should be " + want[i] + ", " + why;
            }
        }
        return null;
    }

    /** A plain sentence when the method left the array it was given changed, or null when it is as it was. */
    private static String changedProblem(CaseState state, String method, int index, int[] before, String name) {
        if (Arrays.equals(state.argumentIntArray(index), before)) {
            return null;
        }
        return method + " changed the " + name + " you gave it. Build a new array.";
    }

    /** fitness returns the number of positions where genes and target hold the same value. */
    private static void fitnessRight(CaseState state, CheckResult result) {
        if (!judges(state, FITNESS, result)) {
            return;
        }
        int[] genes = state.call().args().get(0).intArray();
        int[] target = state.call().args().get(1).intArray();
        int want = fitnessReference(genes, target);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fitness method returned " + got + "; the right answer is " + want
                + ": count the positions where the genes and the target hold the same value");
    }

    /** crossover returns mum's genes before cut and dad's genes from cut on, in a new array. */
    private static void crossoverRight(CaseState state, CheckResult result) {
        if (!judges(state, CROSSOVER, result)) {
            return;
        }
        int[] mum = state.call().args().get(0).intArray();
        int[] dad = state.call().args().get(1).intArray();
        int cut = state.call().args().get(2).intValue();
        int[] want = crossoverReference(mum, dad, cut);
        String changed = changedProblem(state, CROSSOVER, 0, mum, "mum");
        if (changed == null) {
            changed = changedProblem(state, CROSSOVER, 1, dad, "dad");
        }
        if (changed != null) {
            result.fail(changed);
            return;
        }
        String problem = arrayProblem(CROSSOVER, state.returnedIntArray(), want,
                "take mum's genes before index " + cut + " and dad's genes from index " + cut + " on");
        if (problem == null) {
            result.pass();
            return;
        }
        result.fail(problem);
    }

    /** mutate returns a copy of genes with the gene at position flipped. */
    private static void mutateRight(CaseState state, CheckResult result) {
        if (!judges(state, MUTATE, result)) {
            return;
        }
        int[] genes = state.call().args().get(0).intArray();
        int position = state.call().args().get(1).intValue();
        int[] want = mutateReference(genes, position);
        String changed = changedProblem(state, MUTATE, 0, genes, "seed");
        if (changed != null) {
            result.fail(changed);
            return;
        }
        String problem = arrayProblem(MUTATE, state.returnedIntArray(), want,
                "flip only the gene at index " + position + " (0 becomes 1, 1 becomes 0) and keep the rest");
        if (problem == null) {
            result.pass();
            return;
        }
        result.fail(problem);
    }

    /** fittest returns the index of the seed with the highest fitness, the lowest index on a tie. */
    private static void fittestRight(CaseState state, CheckResult result) {
        if (!judges(state, FITTEST, result)) {
            return;
        }
        int[][] population = state.call().args().get(0).intGrid();
        int[] target = state.call().args().get(1).intArray();
        int want = fittestReference(population, target);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        StringBuilder scores = new StringBuilder();
        for (int i = 0; i < population.length; i++) {
            if (i > 0) {
                scores.append(", ");
            }
            scores.append("seed ").append(i).append(" scores ").append(fitnessReference(population[i], target));
        }
        result.fail("your fittest method returned " + got + "; the right answer is " + want + ": " + scores
                + "; the highest score wins, and a tie goes to the lowest index");
    }
}
