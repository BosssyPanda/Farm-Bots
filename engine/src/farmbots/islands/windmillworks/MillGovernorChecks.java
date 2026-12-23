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
 * mill-governor (Windmill Works, IB A1.3.6 control systems): the governor keeps the millstone near a target speed
 * while the wind gusts. The player's Strategy declares {@code int correction(int speed, int target)}, the
 * controller's rule (the error is target - speed; the correction is half of it, {@code (target - speed) / 2} in
 * Java whole-number division), and {@code int[] govern(int speed, int target, int[] gusts)}, the closed loop: for
 * each gust in order the wind changes the speed, the controller works out the correction, the sails move the speed
 * by it, and the new speed is recorded. The harness calls each method itself (wrapper none): case i calls
 * correction when i is even and govern when it is odd, 12 cases each, round = i / 2. Speed 20 to 100, target 40
 * to 80, 1 to 8 gusts of -20 to 20.
 *
 * <p>Rounds, the same shape on every seed. correction: round 0 speed equal to target; round 1 the target 5 above
 * the speed (the answer is 2); round 2 the target 5 below (the answer is -2); round 3 an even error; the others
 * random. govern: round 0 every gust 0 with the start 20 or more away from the target (the speed closes half the
 * gap each step); round 1 one large gust; round 2 eight gusts; round 3 the speed already at the target with gusts
 * that alternate +7 and -7; the others random.
 */
public final class MillGovernorChecks implements ObjectiveChecks {
    private static final String CORRECTION = "correction";
    private static final String GOVERN = "govern";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(CORRECTION, GOVERN);
    private static final int LOWEST_SPEED = 20;
    private static final int HIGHEST_SPEED = 100;
    private static final int LOWEST_TARGET = 40;
    private static final int HIGHEST_TARGET = 80;
    private static final int MOST_GUST = 20;
    private static final int MOST_GUSTS = 8;
    private static final int GAP = 20;
    private static final int STEADY_GUST = 7;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(CORRECTION)) {
            return correctionCase(rng, round);
        }
        return governCase(rng, round);
    }

    private static Case correctionCase(CaseRng rng, int round) {
        int target = rng.nextInt(LOWEST_TARGET, HIGHEST_TARGET + 1);
        int speed;
        switch (round) {
            case 0:
                speed = target;
                break;
            case 1:
                speed = rng.nextInt(LOWEST_TARGET - 5, HIGHEST_TARGET - 4);
                target = speed + 5;
                break;
            case 2:
                speed = target + 5;
                break;
            case 3: {
                int size = 2 * rng.nextInt(1, 11);
                speed = rng.nextBoolean() ? target + size : target - size;
                break;
            }
            default:
                speed = rng.nextInt(LOWEST_SPEED, HIGHEST_SPEED + 1);
                break;
        }
        return new Case("speed " + speed + " and target " + target, Plot.of(1, 1),
                Call.method(CORRECTION, Call.of(speed), Call.of(target)));
    }

    private static Case governCase(CaseRng rng, int round) {
        int target = rng.nextInt(LOWEST_TARGET, HIGHEST_TARGET + 1);
        int speed = rng.nextInt(LOWEST_SPEED, HIGHEST_SPEED + 1);
        int[] gusts;
        switch (round) {
            case 0:
                speed = rng.nextBoolean() ? rng.nextInt(target + GAP, HIGHEST_SPEED + 1) : rng.nextInt(LOWEST_SPEED, target - GAP + 1);
                gusts = new int[rng.nextInt(3, 7)];
                break;
            case 1:
                gusts = new int[] {rng.nextBoolean() ? rng.nextInt(15, MOST_GUST + 1) : -rng.nextInt(15, MOST_GUST + 1)};
                break;
            case 2:
                gusts = randomGusts(rng, MOST_GUSTS);
                break;
            case 3: {
                speed = target;
                gusts = new int[rng.nextInt(2, MOST_GUSTS + 1)];
                int sign = rng.nextBoolean() ? 1 : -1;
                for (int i = 0; i < gusts.length; i++) {
                    gusts[i] = sign * STEADY_GUST;
                    sign = -sign;
                }
                break;
            }
            default:
                gusts = randomGusts(rng, rng.nextInt(1, MOST_GUSTS + 1));
                break;
        }
        return new Case("speed " + speed + ", target " + target + " and the gusts " + Values.list(gusts), Plot.of(1, 1),
                Call.method(GOVERN, Call.of(speed), Call.of(target), Call.of(gusts)));
    }

    private static int[] randomGusts(CaseRng rng, int count) {
        int[] gusts = new int[count];
        for (int i = 0; i < count; i++) {
            gusts[i] = rng.nextInt(-MOST_GUST, MOST_GUST + 1);
        }
        return gusts;
    }

    /** The controller's rule: half the error, whole-number division, which drops the half toward zero. */
    private static int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    /** Shows the example of the task: speed 60 and target 65 give a correction of 2 (half of the error 5, dropped to whole). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int speed = 60;
        int target = 65;
        return new Case("speed " + speed + " and target " + target, Plot.of(1, 1),
                Call.method(CORRECTION, Call.of(speed), Call.of(target)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("correction-right", "Wrong correction", MillGovernorChecks::correctionRight),
                new Check("govern-right", "Wrong speeds", MillGovernorChecks::governRight));
    }

    /** correction returns half of target - speed, dropping the half toward zero; a govern case passes here. */
    private static void correctionRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(CORRECTION)) {
            result.pass();
            return;
        }
        int speed = state.call().args().get(0).intValue();
        int target = state.call().args().get(1).intValue();
        int want = correction(speed, target);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your correction method returned " + got + "; the right answer is " + want + ": the error is " + target + " - " + speed
                + " = " + (target - speed) + ", and the correction is half of it, (target - speed) / 2, with the half dropped toward zero");
    }

    /** govern returns the recorded speed after each gust; a correction case passes here. */
    private static void governRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(GOVERN)) {
            result.pass();
            return;
        }
        int speed = state.call().args().get(0).intValue();
        int target = state.call().args().get(1).intValue();
        int[] gusts = state.call().args().get(2).intArray();
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your govern method returned null; return one recorded speed for each gust");
            return;
        }
        if (got.length != gusts.length) {
            result.fail("your govern method returned " + Values.list(got) + " with " + got.length + " speeds; return one recorded speed for each of the "
                    + gusts.length + " gusts");
            return;
        }
        int current = speed;
        int[] want = new int[gusts.length];
        for (int i = 0; i < gusts.length; i++) {
            int afterGust = current + gusts[i];
            int error = target - afterGust;
            int fix = correction(afterGust, target);
            want[i] = afterGust + fix;
            if (got[i] != want[i]) {
                result.fail("your govern method returned " + Values.list(got) + "; at step " + (i + 1) + " the right speed is " + want[i]
                        + ", not " + got[i] + ": speed " + afterGust + " after the gust, error " + error + ", correction " + fix + ", so "
                        + want[i]);
                return;
            }
            current = want[i];
        }
        result.pass();
    }
}
