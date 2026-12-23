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
import java.util.Arrays;
import java.util.List;

/**
 * tangled-tasks (Windmill Works, IB A1.3.5 multitasking and resource allocation, HL): tasks share resources.
 * {@code int contenders(int[] wants, int resource)} counts the tasks that need 1 resource (resource contention).
 * waitsFor[i] is the task that task i waits for, or -1 for none. {@code boolean inDeadlock(int[] waitsFor, int
 * task)} is true when following the waits from the task leads back to it, and {@code int deadlockedCount(int[]
 * waitsFor)} counts the tasks for which that is true. The harness calls each method itself (wrapper none): case i
 * calls METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. contenders: nobody wants the resource, everybody does,
 * exactly 1 task does, then random. The wait graphs: round 0 has tasks 0 and 1 waiting for each other, round 1 is a
 * chain with no circle, round 2 has a task that waits into a circle without being in it (the case that sends a naive
 * loop round forever), round 3 has a circle of 3 with a task waiting into it, the rest are random.
 */
public final class TangledTasksChecks implements ObjectiveChecks {
    private static final String CONTENDERS = "contenders";
    private static final String IN_DEADLOCK = "inDeadlock";
    private static final String COUNT = "deadlockedCount";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(CONTENDERS, IN_DEADLOCK, COUNT);
    private static final int NONE = -1;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(CONTENDERS)) {
            return contendersCase(rng, round);
        }
        int n = rng.nextInt(4, 8);
        int[] waitsFor = graph(rng, round, n);
        String label = "tasks that wait for " + Values.list(waitsFor);
        if (method.equals(COUNT)) {
            return new Case(label, Plot.of(1, 1), Call.method(COUNT, Call.of(waitsFor)));
        }
        int task = rng.nextInt(n);
        if (round == 2) {
            task = 0;
        } else if (round == 3) {
            task = 3;
        }
        return new Case(label + " and the task " + task, Plot.of(1, 1), Call.method(IN_DEADLOCK, Call.of(waitsFor), Call.of(task)));
    }

    private static Case contendersCase(CaseRng rng, int round) {
        int n = rng.nextInt(4, 9);
        int[] wants = new int[n];
        int resource = rng.nextInt(3);
        for (int i = 0; i < n; i++) {
            wants[i] = rng.nextInt(3);
        }
        if (round == 0) {
            resource = 2;
            for (int i = 0; i < n; i++) {
                wants[i] = rng.nextInt(2);
            }
        } else if (round == 1) {
            Arrays.fill(wants, resource);
        } else if (round == 2) {
            for (int i = 0; i < n; i++) {
                wants[i] = (resource + 1 + rng.nextInt(2)) % 3;
            }
            wants[rng.nextInt(n)] = resource;
        }
        return new Case("tasks that need " + Values.list(wants) + " and the resource " + resource, Plot.of(1, 1), Call.method(CONTENDERS, Call.of(wants), Call.of(resource)));
    }

    private static int[] graph(CaseRng rng, int round, int n) {
        int[] waitsFor = new int[n];
        Arrays.fill(waitsFor, NONE);
        if (round == 0) {
            waitsFor[0] = 1;
            waitsFor[1] = 0;
        } else if (round == 1) {
            for (int i = 0; i < n - 1; i++) {
                waitsFor[i] = i + 1;
            }
        } else if (round == 2) {
            waitsFor[0] = 1;
            waitsFor[1] = 2;
            waitsFor[2] = 1;
        } else if (round == 3) {
            waitsFor[0] = 1;
            waitsFor[1] = 2;
            waitsFor[2] = 0;
            waitsFor[3] = 0;
        } else {
            for (int i = 0; i < n; i++) {
                if (rng.nextInt(10) < 7) {
                    int other = rng.nextInt(n - 1);
                    waitsFor[i] = other >= i ? other + 1 : other;
                }
            }
        }
        return waitsFor;
    }

    private static int contendersOf(int[] wants, int resource) {
        int count = 0;
        for (int want : wants) {
            if (want == resource) {
                count++;
            }
        }
        return count;
    }

    private static boolean deadlockOf(int[] waitsFor, int task) {
        int current = task;
        for (int step = 0; step < waitsFor.length; step++) {
            current = waitsFor[current];
            if (current == NONE) {
                return false;
            }
            if (current == task) {
                return true;
            }
        }
        return false;
    }

    private static int countOf(int[] waitsFor) {
        int count = 0;
        for (int task = 0; task < waitsFor.length; task++) {
            if (deadlockOf(waitsFor, task)) {
                count++;
            }
        }
        return count;
    }

    /** run.call.expected: the right count or flag, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        List<Call.Arg> args = kase.call().args();
        if (method.equals(CONTENDERS)) {
            return contendersOf(args.get(0).intArray(), args.get(1).intValue());
        }
        if (method.equals(IN_DEADLOCK)) {
            return deadlockOf(args.get(0).intArray(), args.get(1).intValue());
        }
        if (method.equals(COUNT)) {
            return countOf(args.get(0).intArray());
        }
        return null;
    }

    /** Shows the example of the task: of 4 tasks, 2 need resource 0. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] wants = {0, 1, 0, 2};
        int resource = 0;
        return new Case("tasks that need " + Values.list(wants) + " and the resource " + resource, Plot.of(1, 1),
                Call.method(CONTENDERS, Call.of(wants), Call.of(resource)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("contenders-right", "Wrong number of contenders", (state, result) -> judgeCount(state, result, CONTENDERS)),
                new Check("deadlock-right", "Wrong deadlock verdict", TangledTasksChecks::judgeFlag),
                new Check("count-right", "Wrong deadlock count", (state, result) -> judgeCount(state, result, COUNT)));
    }

    private static void judgeCount(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] list = state.call().args().get(0).intArray();
        int want = method.equals(CONTENDERS) ? contendersOf(list, state.call().args().get(1).intValue()) : countOf(list);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working = method.equals(CONTENDERS)
                ? "count the tasks whose need is the resource"
                : "a task is in a deadlock when following the waits from it comes back to it, so count those tasks";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }

    private static void judgeFlag(CaseState state, CheckResult result) {
        if (!state.call().name().equals(IN_DEADLOCK)) {
            result.pass();
            return;
        }
        int[] waitsFor = state.call().args().get(0).intArray();
        int task = state.call().args().get(1).intValue();
        boolean want = deadlockOf(waitsFor, task);
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your inDeadlock method returned " + !want + "; following the waits from task " + task + " "
                + (want ? "leads back to it, so it is in a deadlock" : "ends or runs into a circle that does not hold it, so it is not in a deadlock")
                + " and the right answer is " + want);
    }
}
