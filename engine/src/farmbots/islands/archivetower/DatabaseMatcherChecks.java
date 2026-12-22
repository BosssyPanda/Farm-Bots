package farmbots.islands.archivetower;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.List;

/**
 * database-matcher (Archive Tower, IB A3.4.1 types of databases): the farm names a job with 1 word (shop, feed,
 * map, live, hosted or rented). The player writes {@code String modelFor(String job)} (NoSQL, cloud, spatial or
 * in-memory) and {@code int countModel(String[] jobs, String model)} (how many jobs suit that type). The harness
 * calls each method itself (wrapper none): case i calls METHODS.get(i % 2) and each check judges only its own
 * method's cases.
 *
 * <p>Rounds (case index / 2), the same shape on every seed: rounds 0 to 5 ask modelFor about each of the 6 jobs in
 * turn, or give countModel a list in which no job suits the model (round 0), every job suits it (round 1) and
 * a mix (the other rounds). Later modelFor rounds draw the job at random.
 */
public final class DatabaseMatcherChecks implements ObjectiveChecks {
    private static final String MODEL_FOR = "modelFor";
    private static final String COUNT = "countModel";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(MODEL_FOR, COUNT);
    private static final List<String> JOBS = List.of("shop", "feed", "map", "live", "hosted", "rented");
    private static final List<String> MODELS = List.of("NoSQL", "cloud", "spatial", "in-memory");
    private static final int NONE_ROUND = 0;
    private static final int ALL_ROUND = 1;

    private static String modelOf(String job) {
        return switch (job) {
            case "map" -> "spatial";
            case "live" -> "in-memory";
            case "hosted", "rented" -> "cloud";
            default -> "NoSQL";
        };
    }

    private static int countOf(String[] jobs, String model) {
        int total = 0;
        for (String job : jobs) {
            if (modelOf(job).equals(model)) {
                total++;
            }
        }
        return total;
    }

    /** length jobs drawn at random from those that suit the model (fit) or from those that do not. */
    private static String[] drawJobs(CaseRng rng, String model, int length, boolean fit) {
        List<String> pool = new java.util.ArrayList<>();
        for (String job : JOBS) {
            if (modelOf(job).equals(model) == fit) {
                pool.add(job);
            }
        }
        String[] list = new String[length];
        for (int i = 0; i < length; i++) {
            list[i] = pool.get(rng.nextInt(pool.size()));
        }
        return list;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(MODEL_FOR)) {
            String job = round < JOBS.size() ? JOBS.get(round) : JOBS.get(rng.nextInt(JOBS.size()));
            return new Case("the job " + job, Plot.of(1, 1), Call.method(MODEL_FOR, Call.of(job)));
        }
        String model = MODELS.get(rng.nextInt(MODELS.size()));
        int length = rng.nextInt(3, 9);
        String[] jobs;
        if (round == NONE_ROUND) {
            jobs = drawJobs(rng, model, length, false);
        } else if (round == ALL_ROUND) {
            jobs = drawJobs(rng, model, length, true);
        } else {
            jobs = new String[length];
            for (int i = 0; i < length; i++) {
                jobs[i] = JOBS.get(rng.nextInt(JOBS.size()));
            }
        }
        return new Case("the jobs " + Values.strings(jobs) + " and the model " + model, Plot.of(1, 1),
                Call.method(COUNT, Call.of(jobs), Call.of(model)));
    }

    /** run.call.expected: the right type (a String) or the right count (an int). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(MODEL_FOR)) {
            return modelOf(kase.call().args().get(0).stringValue());
        }
        if (method.equals(COUNT)) {
            return countOf(kase.call().args().get(0).stringArray(), kase.call().args().get(1).stringValue());
        }
        return null;
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("model-right", "Wrong database type", DatabaseMatcherChecks::judgeModel),
                new Check("count-right", "Wrong count", DatabaseMatcherChecks::judgeCount));
    }

    private static void judgeModel(CaseState state, CheckResult result) {
        if (!state.call().name().equals(MODEL_FOR)) {
            result.pass();
            return;
        }
        String job = state.call().args().get(0).stringValue();
        String want = modelOf(job);
        String got = state.returnedString();
        if (want.equals(got)) {
            result.pass();
            return;
        }
        result.fail("your modelFor method returned \"" + got + "\" for the job " + job + "; the right answer is \"" + want
                + "\": check the spelling and which type suits that job");
    }

    private static void judgeCount(CaseState state, CheckResult result) {
        if (!state.call().name().equals(COUNT)) {
            result.pass();
            return;
        }
        String[] jobs = state.call().args().get(0).stringArray();
        String model = state.call().args().get(1).stringValue();
        int want = countOf(jobs, model);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your countModel method returned " + got + "; the right answer is " + want + ": " + want + " of the " + jobs.length
                + " jobs suit the type " + model);
    }
}
