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
import java.util.List;

/**
 * fair-water (Observatory, IB A4.4.1 ethics of machine learning): a rule learned from past answers decided which
 * requests got water. village[i] is 0 (Hill) or 1 (Dale) for request i and approved[i] is 1 when the rule said
 * yes. The player writes three methods: {@code double approvalRate(int[] village, int[] approved, int group)}
 * (the share of that village's own requests that were approved), {@code double gap(int[] village, int[] approved)}
 * (the two rates' difference, never negative) and {@code boolean isUnfair(int[] village, int[] approved, double
 * limit)} (the gap is more than limit). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases. Both villages send at least 1 request in
 * every case, so no reference division is by zero. Only isUnfair round 3 has a gap equal to its limit (0.75 - 0.5 and the limit 0.25).
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 gives both villages the same rate (gap 0), round 1
 * favours Dale (a gap above 0.6, so a gap written without its absolute value comes out negative), round 2 favours Hill
 * (Hill's requests all approved, Dale's none, gap 1.0). The other rounds are random, with 2 to 8 requests in each
 * village, so a village can be a small part of the data. Doubles are compared to within 1e-6.
 */
public final class FairWaterChecks implements ObjectiveChecks {
    private static final String RATE = "approvalRate";
    private static final String GAP = "gap";
    private static final String FLAG = "isUnfair";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(RATE, GAP, FLAG);
    private static final List<Double> LIMITS = List.of(0.1, 0.2, 0.25, 0.3, 0.4);
    private static final int EQUAL_ROUND = 0;
    private static final int DALE_ROUND = 1;
    private static final int HILL_ROUND = 2;
    /** The isUnfair round whose gap equals its limit. */
    private static final int TIE_ROUND = 3;
    private static final int HILL = 0;
    private static final int DALE = 1;
    private static final double TOLERANCE = 1e-6;
    private static final double TIE = 1e-9;

    /** The village list: hill zeros then dale ones, in a seeded order. */
    private static int[] villages(CaseRng rng, int hill, int dale) {
        int[] village = new int[hill + dale];
        for (int i = hill; i < village.length; i++) {
            village[i] = DALE;
        }
        return rng.shuffle(village);
    }

    /** The first yesHill Hill requests and the first yesDale Dale requests (in list order) are approved. */
    private static int[] answers(int[] village, int yesHill, int yesDale) {
        int[] approved = new int[village.length];
        int[] seen = new int[2];
        int[] yes = {yesHill, yesDale};
        for (int i = 0; i < village.length; i++) {
            int g = village[i];
            approved[i] = seen[g] < yes[g] ? 1 : 0;
            seen[g]++;
        }
        return approved;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int hill;
        int dale;
        int yesHill;
        int yesDale;
        if (round == EQUAL_ROUND) {
            hill = 2 * rng.nextInt(1, 5);
            dale = 2 * rng.nextInt(1, 5);
            yesHill = hill / 2;
            yesDale = dale / 2;
        } else if (round == DALE_ROUND) {
            hill = rng.nextInt(6, 10);
            dale = rng.nextInt(2, 7);
            yesHill = rng.nextInt(0, hill / 3 + 1);
            yesDale = dale;
        } else if (round == HILL_ROUND) {
            hill = rng.nextInt(3, 7);
            dale = rng.nextInt(3, 7);
            yesHill = hill;
            yesDale = 0;
        } else {
            hill = rng.nextInt(2, 9);
            dale = rng.nextInt(2, 9);
            yesHill = rng.nextInt(0, hill + 1);
            yesDale = rng.nextInt(0, dale + 1);
        }
        int[] village = villages(rng, hill, dale);
        int[] approved = answers(village, yesHill, yesDale);
        String lists = "the village " + Values.list(village) + " and approved " + Values.list(approved);
        if (method.equals(RATE)) {
            int group = rng.nextInt(2);
            return new Case(lists + " for village " + group, Plot.of(1, 1), Call.method(RATE, Call.of(village), Call.of(approved), Call.of(group)));
        }
        if (method.equals(GAP)) {
            return new Case(lists, Plot.of(1, 1), Call.method(GAP, Call.of(village), Call.of(approved)));
        }
        if (round == TIE_ROUND) {
            village = villages(rng, 4, 4);
            approved = answers(village, 3, 2);
            lists = "the village " + Values.list(village) + " and approved " + Values.list(approved);
            return new Case(lists + " and the limit 0.25", Plot.of(1, 1), Call.method(FLAG, Call.of(village), Call.of(approved), Call.of(0.25)));
        }
        double gap = gapOf(village, approved);
        int pick = rng.nextInt(LIMITS.size());
        double limit = LIMITS.get(pick);
        if (Math.abs(gap - limit) < TIE) {
            limit = LIMITS.get((pick + 1) % LIMITS.size());
        }
        return new Case(lists + " and the limit " + limit, Plot.of(1, 1), Call.method(FLAG, Call.of(village), Call.of(approved), Call.of(limit)));
    }

    private static double rateOf(int[] village, int[] approved, int group) {
        int asked = 0;
        int water = 0;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == group) {
                asked++;
                water += approved[i];
            }
        }
        return (double) water / asked;
    }

    private static double gapOf(int[] village, int[] approved) {
        return Math.abs(rateOf(village, approved, HILL) - rateOf(village, approved, DALE));
    }

    /** run.call.expected: the right rate or gap (a double) or the right flag (a boolean), as judge computes it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int[] village = kase.call().args().get(0).intArray();
        int[] approved = kase.call().args().get(1).intArray();
        if (method.equals(RATE)) {
            return rateOf(village, approved, kase.call().args().get(2).intValue());
        }
        if (method.equals(GAP)) {
            return gapOf(village, approved);
        }
        if (method.equals(FLAG)) {
            return gapOf(village, approved) > kase.call().args().get(2).doubleValue();
        }
        return null;
    }

    /** The briefing's example for Dale (village 1): 2 requests, 1 of them approved. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] village = {0, 0, 1, 1};
        int[] approved = {1, 1, 1, 0};
        return new Case("the village " + Values.list(village) + " and approved " + Values.list(approved) + " for village 1", Plot.of(1, 1),
                Call.method(RATE, Call.of(village), Call.of(approved), Call.of(1)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("rate-right", "Wrong approval rate", (state, result) -> judgeNumber(state, result, RATE)),
                new Check("gap-right", "Wrong gap", (state, result) -> judgeNumber(state, result, GAP)),
                new Check("flag-right", "Wrong flag", FairWaterChecks::judgeFlag));
    }

    /** Judges the rate or gap cases; a case that called another method passes. */
    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] village = state.call().args().get(0).intArray();
        int[] approved = state.call().args().get(1).intArray();
        double want;
        String working;
        if (method.equals(RATE)) {
            int group = state.call().args().get(2).intValue();
            want = rateOf(village, approved, group);
            int sent = count(village, group);
            int ok = water(village, approved, group);
            working = "village " + group + " sent " + Values.count(sent, "request", "requests") + " and " + (ok == 1 ? "1 was" : ok + " were")
                    + " approved, so the rate is " + ok + " / " + sent;
        } else {
            want = gapOf(village, approved);
            working = "Hill's rate is " + rateOf(village, approved, HILL) + " and Dale's is " + rateOf(village, approved, DALE)
                    + ", so the gap is the difference of the two with its sign dropped";
        }
        double got = state.returnedDouble();
        if (Math.abs(got - want) <= TOLERANCE * Math.max(1.0, Math.abs(want))) {
            result.pass();
            return;
        }
        String detail = "your " + method + " method returned " + got + "; the right answer is " + want + ": " + working;
        boolean fractionDue = want > TOLERANCE && want < 1.0 - TOLERANCE;
        if (fractionDue && (got == 0.0 || got == 1.0)) {
            detail += "; if you divided two whole numbers, Java dropped the fraction: make one a double";
        }
        if (got < 0) {
            detail += "; a gap is never negative: Math.abs drops the minus sign";
        }
        result.fail(detail);
    }

    private static void judgeFlag(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FLAG)) {
            result.pass();
            return;
        }
        int[] village = state.call().args().get(0).intArray();
        int[] approved = state.call().args().get(1).intArray();
        double limit = state.call().args().get(2).doubleValue();
        double gap = gapOf(village, approved);
        boolean want = gap > limit;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your isUnfair method returned " + !want + "; the gap is " + gap + " and the limit is " + limit + ", so the gap is "
                + (want ? "more" : "not more") + " than the limit and the right answer is " + want);
    }

    private static int count(int[] village, int group) {
        int total = 0;
        for (int v : village) {
            if (v == group) {
                total++;
            }
        }
        return total;
    }

    private static int water(int[] village, int[] approved, int group) {
        int total = 0;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == group) {
                total += approved[i];
            }
        }
        return total;
    }
}
