package farmbots.islands.windmillworks;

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
 * bell-or-look (Windmill Works, IB A1.3.4 polling and interrupt handling): signal[t] is 1 when a device has an
 * event at tick t. The CPU polls at tick 0 and every interval ticks, each poll costing 1 unit; an interrupt costs
 * cost units for each event and waits 0 ticks. The player writes {@code int pollChecks(int[] signal, int interval)}
 * (the polls), {@code int pollDelay(int[] signal, int interval)} (the ticks all events wait for the next poll at or
 * after their tick) and {@code boolean pollingCheaper(int[] signal, int interval, int cost)} (polls below events
 * times cost). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and each
 * check judges only its own method's cases. Round 3 of pollingCheaper is a tie (polls equal events times cost), which must give false; the other rounds have no tie.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. pollChecks: busy, quiet, one event, then random.
 * pollDelay: events only on poll ticks (delay 0), events 1 tick after a poll (the longest wait), no events, then
 * random. pollingCheaper: every tick has an event (polling wins), no event (interrupts win), 1 event, then random.
 */
public final class BellOrLookChecks implements ObjectiveChecks {
    private static final String CHECKS = "pollChecks";
    private static final String DELAY = "pollDelay";
    private static final String CHEAPER = "pollingCheaper";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(CHECKS, DELAY, CHEAPER);
    /** The round of pollingCheaper where polls equal events times cost. */
    private static final int TIE_ROUND = 3;

    private static int[] signal(CaseRng rng, int round, String method, int length, int interval) {
        int[] signal = new int[length];
        if (method.equals(DELAY) && round < 2) {
            for (int t = 0; t < length; t++) {
                boolean onPoll = t % interval == 0;
                signal[t] = round == 0 ? (onPoll && rng.nextBoolean() ? 1 : 0) : (t % interval == 1 ? 1 : 0);
            }
            return signal;
        }
        if (round == 0 && !method.equals(DELAY)) {
            java.util.Arrays.fill(signal, 1);
            return signal;
        }
        if (round == 1 || (round == 2 && method.equals(DELAY))) {
            return signal;
        }
        if (round == 2) {
            signal[rng.nextInt(length)] = 1;
            return signal;
        }
        for (int t = 0; t < length; t++) {
            signal[t] = rng.nextInt(10) < 4 ? 1 : 0;
        }
        return signal;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int length = rng.nextInt(8, 17);
        int interval = rng.nextInt(2, 6);
        int[] signal = signal(rng, round, method, length, interval);
        if (method.equals(CHEAPER) && round == TIE_ROUND) {
            // 9 ticks polled every 3 ticks give 3 polls; 1 event at cost 3 gives 3 units: a tie.
            length = 9;
            interval = 3;
            signal = new int[length];
            signal[rng.nextInt(length)] = 1;
        }
        String label = "the signal " + Values.list(signal) + " and the interval " + interval;
        if (method.equals(CHEAPER)) {
            int cost = rng.nextInt(2, 5);
            if (round == TIE_ROUND) {
                cost = 3;
            } else if (checksOf(signal, interval) == eventsOf(signal) * cost) {
                cost++;
            }
            return new Case("the signal " + Values.list(signal) + ", the interval " + interval + " and the cost " + cost, Plot.of(1, 1), Call.method(CHEAPER, Call.of(signal), Call.of(interval), Call.of(cost)));
        }
        return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(signal), Call.of(interval)));
    }

    private static int checksOf(int[] signal, int interval) {
        int checks = 0;
        for (int t = 0; t < signal.length; t++) {
            if (t % interval == 0) {
                checks++;
            }
        }
        return checks;
    }

    private static int eventsOf(int[] signal) {
        int events = 0;
        for (int value : signal) {
            events += value;
        }
        return events;
    }

    private static int delayOf(int[] signal, int interval) {
        int delay = 0;
        for (int t = 0; t < signal.length; t++) {
            if (signal[t] == 1) {
                delay += (interval - t % interval) % interval;
            }
        }
        return delay;
    }

    /** run.call.expected: the right count, delay or flag, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int[] signal = kase.call().args().get(0).intArray();
        int interval = kase.call().args().get(1).intValue();
        if (method.equals(CHECKS)) {
            return checksOf(signal, interval);
        }
        if (method.equals(DELAY)) {
            return delayOf(signal, interval);
        }
        if (method.equals(CHEAPER)) {
            return checksOf(signal, interval) < eventsOf(signal) * kase.call().args().get(2).intValue();
        }
        return null;
    }

    /** Shows the example of the task: a signal of length 9 with events at ticks 1 and 6, polled every 3 ticks, costs 3 polls. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] signal = {0, 1, 0, 0, 0, 0, 1, 0, 0};
        int interval = 3;
        String label = "the signal " + Values.list(signal) + " and the interval " + interval;
        return new Case(label, Plot.of(1, 1), Call.method(CHECKS, Call.of(signal), Call.of(interval)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("checks-right", "Wrong number of polls", (state, result) -> judgeNumber(state, result, CHECKS)),
                new Check("delay-right", "Wrong delay", (state, result) -> judgeNumber(state, result, DELAY)),
                new Check("cheaper-right", "Wrong cost verdict", BellOrLookChecks::judgeCheaper));
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] signal = state.call().args().get(0).intArray();
        int interval = state.call().args().get(1).intValue();
        int want = method.equals(CHECKS) ? checksOf(signal, interval) : delayOf(signal, interval);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working = method.equals(CHECKS)
                ? "the CPU polls at tick 0 and then every " + interval + " ticks, and the signal has " + signal.length + " ticks"
                : "an event at tick t waits until the next poll at or after t, which is 0 ticks when t is a poll tick";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }

    private static void judgeCheaper(CaseState state, CheckResult result) {
        if (!state.call().name().equals(CHEAPER)) {
            result.pass();
            return;
        }
        int[] signal = state.call().args().get(0).intArray();
        int interval = state.call().args().get(1).intValue();
        int cost = state.call().args().get(2).intValue();
        int polls = checksOf(signal, interval);
        int interrupts = eventsOf(signal) * cost;
        boolean want = polls < interrupts;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your pollingCheaper method returned " + !want + "; polling uses " + polls + " units and interrupts use " + eventsOf(signal)
                + " events times " + cost + " = " + interrupts + ", so the right answer is " + want);
    }
}
