package farmbots.harness;

import farmbots.api.Crop;
import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.core.ApiMethod;
import farmbots.core.Budget;
import farmbots.core.BudgetStop;
import farmbots.core.Clock;
import farmbots.core.Envelope;
import farmbots.core.Diagnostic;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.OpCounter;
import farmbots.core.OutputCap;
import farmbots.core.PlayerProgram;
import farmbots.core.RunSession;
import farmbots.core.StackProbe;
import farmbots.core.Status;
import farmbots.core.Watchdog;
import farmbots.verify.AllowList;
import farmbots.verify.CaseLoader;
import farmbots.verify.EntryPoint;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.PlayerMethod;
import farmbots.verify.SourceMap;
import farmbots.verify.StructureRules;
import java.lang.management.ManagementFactory;
import java.lang.management.ThreadMXBean;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;

/**
 * The hidden harness (AGENTS.md §5.3; M1 step 4; blueprint A6 and D10): runs a program that passed the
 * objective's Gate on the objective's hidden cases and returns the verdict.
 *
 * <p>When it is built it makes every case (case i from CaseRng.forCase(seed, objective id, i)) and checks
 * the objective, before any player code runs; an objective it cannot run is a {@link SpecError}. Then
 * {@link #run()} runs the cases in order on the calling thread, which must have run the rehearsal
 * (core/Rehearsal) first. Each case gets a new class loader (static fields start over), its own budget
 * with Limits.CASE_STEP_LIMIT engine calls as the primary limit and Limits.CASE_DEADLINE_MILLIS of wall
 * time as a safety net (A6), and a StackProbe for runtime evidence. A case's status comes from its
 * budget's sticky state, as in run mode (RunSession): a step or time limit, then a torn engine call or
 * write, then the tick limit, then what the call threw.
 *
 * <p>The verdict lists the harness's own check, {@link #COMPLETES} (every case finished: no runtime
 * error, no limit), then the objective's checks in declaration order. Each failed check reports its first
 * failing case in plain words: the category and the counterexample (rule R5). In an objective run the island replays
 * the visible case, never a hidden one (coordinator ruling 2026-12-13), so the visible case is judged too, for the
 * words only: a check (completes included) the visible case also failed reports the visible case's words, and every
 * other failure says it comes from another hidden test ("Wrong result on another hidden test. For ..."). A check judges only the
 * cases that completed; a check that could not judge a case does not pass. No player-defined method runs
 * while the verdict is written: values come from the engine and the objective, and an exception's message
 * and stack are read only when no player class overrides the method that reads them.
 *
 * <p>Two endings stop the run early with the cases done so far, the rest failed: an out-of-memory case
 * (memory_limit), and the run's own deadline (D10): {@link #expire()} ends the running case at its next
 * engine call and the run is time_limit. A case that never calls the engine cannot be stopped; the
 * command's watchdog then writes {@link #timeLimitVerdict()} itself and halts the JVM.
 *
 * <p>An objective run (run mode with a registered objective, M1 step 6) also runs the visible case first: a typical
 * case, one past the hidden cases ({@link #visibleIndex}), from the objective's fixed {@link #VISIBLE_SEED}, so the
 * player sees the same field on every Run and never a pinned edge case. It runs
 * exactly as a hidden case runs (its own loader and budget, Strategy.run or the case's call), except that its
 * session records frames for the replay, and it never counts toward the verdict. The harness only runs it: the
 * command reads the replay from {@link #visibleSession()}, so grading never touches the replay.
 */
public final class Harness {
    /** The harness's own check, first in every verdict: every case finished without an error or a limit. */
    public static final String COMPLETES = "completes";
    /**
     * The run seed of the visible field (M1 step 6): the visible case is case n of CaseRng.forCase(VISIBLE_SEED,
     * objective id, n), with n = {@link #visibleIndex}, a stream fixed per objective, independent of the run id that
     * seeds the hidden cases.
     */
    public static final long VISIBLE_SEED = 0L;

    /** How the run ended: ok, time_limit or memory_limit with a verdict, or compile_error with a diagnostic and no verdict. */
    public record Result(Status status, List<Diagnostic> diagnostics, Verdict verdict) {
        public Result {
            Objects.requireNonNull(status, "status");
            diagnostics = List.copyOf(diagnostics);
        }
    }

    /**
     * How the visible run ended (M1 step 6): ok (the call returned, or the day's ticks ran out; an Exception the
     * objective judges is an answer, so ok too), time_limit, memory_limit, or runtime_error with what was thrown,
     * described without running player code.
     */
    public record VisibleOutcome(Status status, CaseState.Thrown thrown) {
        public VisibleOutcome {
            Objects.requireNonNull(status, "status");
            if ((status == Status.RUNTIME_ERROR) != (thrown != null)) {
                throw new IllegalArgumentException("a visible run's thrown exception comes exactly with runtime_error");
            }
        }
    }

    /** The return types the harness reads without calling player code. */
    private static final List<String> RETURN_TYPES = List.of("void", "int", "long", "boolean", "double", "String", "int[]", "String[]", "int[][]");
    private static final Runnable NOTHING = () -> { };
    private static final long NANOS_PER_MILLI = 1_000_000L;
    private static final int MILLIS_SCALE = 3;
    /** Ends each "Too slow" sentence: a beginner who reads only "slow" tries to speed a loop up that never stops. */
    private static final String LOOP_HINT = " A loop may never end.";
    private static final String GET_MESSAGE = "getMessage";
    private static final String GET_STACK_TRACE = "getStackTrace";

    private final ObjectiveSpec spec;
    private final PlayerCompiler.Compilation compilation;
    private final CaseLoader classes;
    private final OutputCap output;
    private final Clock clock;
    private final long seed;
    private final String codeHash;
    private final long caseDeadlineMillis;
    private final List<Check> checks;
    /** The API methods the checks count (ObjectiveSpec.sampledApis), and their ApiMethod mask: every call of them is sampled. */
    private final Set<String> sampledApis;
    private final long sampledMask;
    private final List<Case> cases;
    /** The visible field's case (M1 step 6): {@link #visibleCase(ObjectiveSpec)}. */
    private final Case visibleCase;
    /** The visible run's session, budget and call, made by visibleSession(). */
    private volatile RunSession visibleSession;
    /** The visible case's stack probe (its runtime evidence), kept to judge the case after its run. */
    private StackProbe visibleProbe;
    /**
     * What the visible case showed, once {@link #runVisible()} judged it, for the words only: [0] its completes failure,
     * [k] check k's failure, null where it did not fail. Null before, and in a run with no visible case.
     */
    private volatile String[] visibleFailures;
    /**
     * The tiles of the visible field that ended other than the goal says, when the visible case failed and the spec names
     * the field it demands (ObjectiveSpec.expectedField); null otherwise. Only the visible case fills it, never a hidden one.
     */
    private volatile List<Envelope.WrongTile> visibleTiles;
    private Budget visibleBudget;
    private Invocation visibleInvocation;

    /** Guards the progress below: the watchdog's thread reads it for timeLimitVerdict(). */
    private final Object lock = new Object();
    /** Per check (index 0: completes), the message of its first failing case, or null. */
    private final String[] failures;
    /** Per check (index 0 unused), why it could not judge its first unjudged case, or null. */
    private final String[] unjudged;
    private long compares;
    private long swaps;
    private long probes;
    /** How many ended cases completed and passed every check (verdict.cases). */
    private int passedCases;
    /** The case running, or -1. */
    private int running = -1;
    /** How many cases have ended. */
    private int ended;
    private volatile boolean expired;
    private volatile Budget current;

    /**
     * spec: the objective; compilation: the player's program, compiled through {@link #gate(ObjectiveSpec,
     * FeatureSet)} and ok; output: the run's one output cap; seed: the run's seed (0 to Limits.MAX_SEED);
     * codeHash: the graded code's hash (Hashes.codeHash); caseDeadlineMillis: each case's safety net in computing
     * time (Limits.CASE_DEADLINE_MILLIS). Throws SpecError for an objective it cannot run.
     */
    public Harness(ObjectiveSpec spec, PlayerCompiler.Compilation compilation, OutputCap output, Clock clock, long seed, String codeHash,
            long caseDeadlineMillis) {
        this.spec = Objects.requireNonNull(spec, "spec");
        this.compilation = Objects.requireNonNull(compilation, "compilation");
        this.output = Objects.requireNonNull(output, "output");
        this.clock = Objects.requireNonNull(clock, "clock");
        this.codeHash = Objects.requireNonNull(codeHash, "codeHash");
        if (!compilation.ok() || compilation.structure() == null) {
            throw new IllegalArgumentException("the harness runs only a program that passed Harness.gate(...)");
        }
        if (seed < 0 || seed > Limits.MAX_SEED) {
            throw new IllegalArgumentException("a seed runs from 0 to " + Limits.MAX_SEED + ", not " + seed);
        }
        if (caseDeadlineMillis < 1) {
            throw new IllegalArgumentException("a case's deadline must be positive, got " + caseDeadlineMillis);
        }
        this.seed = seed;
        this.caseDeadlineMillis = caseDeadlineMillis;
        String id = spec.id();
        if (id == null || id.length() > Limits.MAX_OBJECTIVE_ID_CHARS || !Pattern.matches(Limits.OBJECTIVE_ID_PATTERN, id)) {
            throw new SpecError("an objective id must match " + Limits.OBJECTIVE_ID_PATTERN + ", not " + id);
        }
        this.checks = checks(spec);
        this.sampledApis = sampledApis(spec);
        this.sampledMask = ApiMethod.mask(sampledApis);
        this.cases = cases(spec, seed);
        this.visibleCase = visibleCase(spec);
        this.classes = new CaseLoader(compilation.classes());
        this.failures = new String[checks.size() + 1];
        this.unjudged = new String[checks.size() + 1];
    }

    /** The Gate for the objective: the standard allowlist, these features, its rules and roots; it hands back structure facts. */
    public static Gate gate(ObjectiveSpec spec, FeatureSet features) {
        return new Gate(AllowList.STANDARD, features, spec.structureRules(), roots(spec)).summarizing();
    }

    /**
     * The structure-fact roots of the objective: its own roots() first, in order, then each method the
     * harness calls (each HARNESS requiresMethod rule's, or Strategy.run when there is none) not listed yet.
     */
    public static List<StructureRules.Root> roots(ObjectiveSpec spec) {
        List<StructureRules.Root> called = StructureRules.harnessRoots(spec.structureRules());
        List<StructureRules.Root> roots = new ArrayList<>(spec.roots());
        for (StructureRules.Root root : called.isEmpty() ? List.of(StructureRules.RUN) : called) {
            if (!roots.contains(root)) {
                roots.add(root);
            }
        }
        return List.copyOf(roots);
    }

    /**
     * Runs every case on this thread and returns the verdict: ok, or time_limit (D10) or memory_limit with
     * the cases done so far. compile_error, with no verdict, when Strategy lacks a method the cases call.
     */
    public Result run() {
        Optional<Diagnostic> missing = missingMethod();
        if (missing.isPresent()) {
            return new Result(Status.COMPILE_ERROR, List.of(missing.get()), null);
        }
        for (int index = 0; index < cases.size(); index++) {
            if (expired) {
                synchronized (lock) {
                    stopped(failures, unjudged, cases.get(index), false);
                }
                return new Result(Status.TIME_LIMIT, List.of(), verdict());
            }
            Status stop = runCase(index);
            if (stop != null) {
                return new Result(stop, List.of(), verdict());
            }
        }
        return new Result(Status.OK, List.of(), verdict());
    }

    /**
     * The visible run's session (M1 step 6): the visible case on its plot, recording frames, with its own class
     * loader, budget (the case's ticks and Limits.CASE_STEP_LIMIT engine calls) and runtime evidence, as a hidden
     * case gets. Made on the first call, after {@link #missingMethod()} found nothing missing; run it with {@link
     * #runVisible()}. The command reads the replay from it; the harness never does.
     */
    public RunSession visibleSession() {
        if (visibleSession == null) {
            PlayerClassLoader loader = classes.newLoader();
            StackProbe probe = new StackProbe(loader, compilation.structure().loops());
            Budget budget = new Budget(visibleCase.tickLimit(), Limits.CASE_STEP_LIMIT, probe, sampledMask);
            RunSession session = new RunSession(budget, output, visibleCase.plot(), true);
            visibleInvocation = invocation(visibleCase.call(), loader, session);
            visibleBudget = budget;
            visibleProbe = probe;
            visibleSession = session;
        }
        return visibleSession;
    }

    /**
     * Runs the visible case on this thread, which must have run the rehearsal, exactly as a hidden case runs: its
     * call on its session, its budget, the case deadline as a safety net and the run's deadline through {@link
     * #expire()}. Seals the session afterwards. It never counts toward the verdict.
     */
    public VisibleOutcome runVisible() {
        RunSession session = visibleSession();
        Budget budget = visibleBudget;
        current = budget;
        if (expired) {
            // expire() came before the visible run was announced, or raced with it.
            budget.expire();
        }
        Watchdog timer = caseTimer(budget);
        RunSession.Outcome outcome;
        try {
            outcome = session.run(visibleInvocation);
        } finally {
            timer.cancel();
        }
        Optional<BudgetStop.Reason> limit = budget.limitReached();
        session.seal();
        current = null;
        // Judged as a hidden case is, for the words only: the visible case never counts toward the verdict.
        visibleFailures = findings("the visible case", visibleCase, session, budget, visibleProbe, visibleInvocation, outcome, limit, false).failed();
        if (outcome.status() != Status.RUNTIME_ERROR) {
            return new VisibleOutcome(outcome.status(), null);
        }
        if (spec.judgesThrows() && outcome.thrown() instanceof Exception) {
            // The objective judges a thrown Exception as the method's answer, as it does on a hidden case.
            return new VisibleOutcome(Status.OK, null);
        }
        return new VisibleOutcome(Status.RUNTIME_ERROR, describe(outcome.thrown()));
    }

    /**
     * The tiles the visible run got wrong (run.wrongTiles): at most {@link Limits#MAX_WRONG_TILES}, row by row from the top,
     * each with the crop the goal has there (Crop.NONE: the tile should be empty). Null when the visible case passed, did
     * not finish, or the objective names no single right field. Runs no player code; call it after {@link #runVisible()}.
     */
    public List<Envelope.WrongTile> visibleTiles() {
        return visibleTiles;
    }

    /**
     * The visible call of a method challenge (M1 step 10): the method, its arguments as written in the case and,
     * once the call returned, its return value; null when the visible case calls Strategy.run. Safe from any thread
     * and before, during or after the visible run; runs no player code.
     */
    public Envelope.VisibleCall visibleCall() {
        Call call = visibleCase.call();
        if (call.isRun()) {
            return null;
        }
        List<String> args = new ArrayList<>();
        for (Call.Arg arg : call.args()) {
            args.add(Literals.argument(arg));
        }
        String type = harnessRule(spec, call).returns();
        String returned = null;
        RunSession started = visibleSession;
        Invocation invocation = started == null ? null : visibleInvocation;
        if (invocation != null && invocation.returned && !type.equals("void")) {
            returned = Literals.returned(type, invocation.value);
        }
        return new Envelope.VisibleCall(call.name(), args, returned, expectedLiteral(call, type));
    }

    /**
     * The visible case's one right return value as a literal (run.call.expected), or null when the objective's checks
     * name none. A value that does not fit the declared return type is a SpecError: the content tests catch it.
     */
    private String expectedLiteral(Call call, String type) {
        Object right = spec.expected(visibleCase);
        if (right == null) {
            return null;
        }
        if (type.equals("void")) {
            throw new SpecError(spec.id() + ": the checks name an expected value, but " + call.signature() + " is void");
        }
        try {
            return Literals.returned(type, right);
        } catch (ClassCastException e) {
            throw new SpecError(spec.id() + ": the expected value is a " + right.getClass().getSimpleName() + ", but "
                    + call.signature() + " returns " + type);
        }
    }

    /**
     * The run's deadline has passed (D10), from the command's watchdog: the running case stops at its next
     * engine call, no later case starts, and the run ends as time_limit.
     */
    public void expire() {
        expired = true;
        Budget budget = current;
        if (budget != null) {
            budget.expire();
        }
    }

    /**
     * The verdict as it stands, for the watchdog's time_limit envelope (D10): the cases that ended; the
     * case running (or the next one) fails completes; checks that have not failed yet did not judge it.
     * Safe from any thread; runs no player code.
     */
    public Verdict timeLimitVerdict() {
        synchronized (lock) {
            String[] failed = failures.clone();
            String[] skipped = unjudged.clone();
            if (running >= 0) {
                stopped(failed, skipped, cases.get(running), true);
            } else if (ended < cases.size()) {
                stopped(failed, skipped, cases.get(ended), false);
            }
            return render(failed, skipped);
        }
    }

    private static List<Check> checks(ObjectiveSpec spec) {
        List<Check> checks = spec.checks();
        if (checks == null || checks.isEmpty()) {
            throw new SpecError("the objective " + spec.id() + " has no checks: every objective needs at least one check");
        }
        Set<String> ids = new HashSet<>();
        for (Check check : checks) {
            if (check == null) {
                throw new SpecError("the objective " + spec.id() + " lists a null check");
            }
            if (!ids.add(check.id())) {
                throw new SpecError("the objective " + spec.id() + " has two checks with the id " + check.id());
            }
        }
        return List.copyOf(checks);
    }

    /** The API methods the checks count (ObjectiveSpec.sampledApis); SpecError for null or a name the API lacks. */
    private static Set<String> sampledApis(ObjectiveSpec spec) {
        Set<String> names = spec.sampledApis();
        if (names == null) {
            throw new SpecError("the objective " + spec.id() + " has no sampledApis(): return Set.of() when its checks count no calls");
        }
        try {
            Set<String> copy = Set.copyOf(names);
            ApiMethod.mask(copy);
            return copy;
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new SpecError("the objective " + spec.id() + " samples an API method it cannot: " + e.getMessage(), e);
        }
    }

    private static List<Case> cases(ObjectiveSpec spec, long seed) {
        int count = spec.caseCount();
        if (count < spec.minCases() || count > Limits.MAX_CASES) {
            throw new SpecError("the objective " + spec.id() + " has " + count + " cases; it needs " + spec.minCases() + " to " + Limits.MAX_CASES
                    + (spec.minCases() == Limits.MIN_CASES ? " (rule R2)" : ""));
        }
        List<StructureRules.Root> roots = roots(spec);
        List<Case> made = new ArrayList<>(count);
        for (int index = 0; index < count; index++) {
            Case kase;
            try {
                kase = spec.makeCase(CaseRng.forCase(seed, spec.id(), index), index);
            } catch (RuntimeException e) {
                throw new SpecError("the objective " + spec.id() + " could not make case " + index + ": " + e, e);
            }
            if (kase == null) {
                throw new SpecError("the objective " + spec.id() + " made no case " + index);
            }
            validate(spec, roots, kase, index);
            made.add(kase);
        }
        return List.copyOf(made);
    }

    /**
     * The visible case's index (M1 step 6): one past the hidden cases. Objectives pin their edge cases (one stall, no
     * crops, the shortest run) among the hidden indexes, so this index always makes a typical case.
     */
    public static int visibleIndex(ObjectiveSpec spec) {
        return spec.caseCount();
    }

    /**
     * The visible case (M1 step 6), checked as the hidden cases are and made by spec.makeVisibleCase, which an objective
     * may override so a correct program acts on the field the island replays; SpecError when the objective cannot make it.
     */
    public static Case visibleCase(ObjectiveSpec spec) {
        int index = visibleIndex(spec);
        Case kase;
        try {
            kase = spec.makeVisibleCase(CaseRng.forCase(VISIBLE_SEED, spec.id(), index), index);
        } catch (RuntimeException e) {
            throw new SpecError("the objective " + spec.id() + " could not make its visible case: " + e, e);
        }
        if (kase == null) {
            throw new SpecError("the objective " + spec.id() + " made no visible case");
        }
        validate(spec, roots(spec), kase, index);
        return kase;
    }

    /** The case's call must be one the harness can make and read back, with the API objects its plot has. */
    private static void validate(ObjectiveSpec spec, List<StructureRules.Root> roots, Case kase, int index) {
        Call call = kase.call();
        String where = "case " + index + " of " + spec.id();
        if (call.isRun()) {
            if (!roots.contains(StructureRules.RUN)) {
                throw new SpecError(where + " calls Strategy.run, but the harness calls " + roots + ": list StructureRules.RUN in roots() to call both");
            }
        } else {
            StructureRules.Rule rule = harnessRule(spec, call);
            if (rule == null) {
                throw new SpecError(where + " calls " + call.signature() + ", which no HARNESS requiresMethod rule declares");
            }
            if (!RETURN_TYPES.contains(rule.returns())) {
                throw new SpecError(where + " calls " + call.signature() + ", which returns " + rule.returns() + "; the harness reads only "
                        + String.join(", ", RETURN_TYPES) + " without calling player code");
            }
        }
        for (Call.Arg arg : call.args()) {
            if (arg.kind() == Call.Kind.SHELF && !kase.plot().hasShelf()) {
                throw new SpecError(where + " passes a shelf, but its plot has none");
            }
            if (arg.kind() == Call.Kind.LEDGER && !kase.plot().hasLedger()) {
                throw new SpecError(where + " passes a ledger, but its plot has none");
            }
        }
    }

    /** The HARNESS requiresMethod rule that declares the call's name and parameter types, or null. */
    private static StructureRules.Rule harnessRule(ObjectiveSpec spec, Call call) {
        for (StructureRules.Rule rule : spec.structureRules()) {
            if (rule.caller() == StructureRules.Caller.HARNESS && rule.target().equals(call.name()) && rule.params().equals(call.paramTypes())) {
                return rule;
            }
        }
        return null;
    }

    /**
     * Strategy.run or the called methods of the hidden cases and the visible case, each looked up once on a scratch
     * loader (classes are loaded, not initialized: no player code runs): the compile_error diagnostic for the first
     * one missing.
     */
    public Optional<Diagnostic> missingMethod() {
        PlayerClassLoader loader = classes.newLoader();
        Set<String> seen = new HashSet<>();
        List<Case> called = new ArrayList<>(cases);
        called.add(visibleCase);
        for (Case kase : called) {
            Call call = kase.call();
            if (!seen.add(call.signature())) {
                continue;
            }
            if (call.isRun()) {
                if (EntryPoint.find(loader).isEmpty()) {
                    return Optional.of(EntryPoint.missing());
                }
            } else if (method(loader, call).isEmpty()) {
                return Optional.of(PlayerMethod.missing(harnessRule(spec, call).returns() + " " + call.signature()));
            }
        }
        return Optional.empty();
    }

    private Optional<PlayerMethod> method(PlayerClassLoader loader, Call call) {
        List<Class<?>> params = new ArrayList<>();
        for (Call.Arg arg : call.args()) {
            params.add(parameterClass(arg.kind()));
        }
        return PlayerMethod.find(loader, call.name(), params, returnClass(harnessRule(spec, call).returns()));
    }

    private static Class<?> parameterClass(Call.Kind kind) {
        switch (kind) {
            case SHELF:
                return Shelf.class;
            case LEDGER:
                return Ledger.class;
            case FARM:
                return Farm.class;
            case DRONE:
                return Drone.class;
            case INT:
                return int.class;
            case LONG:
                return long.class;
            case BOOLEAN:
                return boolean.class;
            case DOUBLE:
                return double.class;
            case STRING:
                return String.class;
            case INT_ARRAY:
                return int[].class;
            case STRING_ARRAY:
                return String[].class;
            case INT_GRID:
                return int[][].class;
            default:
                throw new IllegalStateException("no parameter class for " + kind);
        }
    }

    private static Class<?> returnClass(String type) {
        switch (type) {
            case "void":
                return void.class;
            case "int":
                return int.class;
            case "long":
                return long.class;
            case "boolean":
                return boolean.class;
            case "double":
                return double.class;
            case "String":
                return String.class;
            case "int[]":
                return int[].class;
            case "String[]":
                return String[].class;
            case "int[][]":
                return int[][].class;
            default:
                throw new IllegalStateException("the harness cannot read a " + type);
        }
    }

    /**
     * The safety net of the case this thread is about to run: its budget expires once the thread has computed for the case's time. On a
     * busy machine the thread also waits for the processor. That is not the player's time, so when the wall clock says the time is up, the
     * thread's own CPU time decides and what is left of it still runs. The run's watchdog ends everything at its deadline as before.
     */
    private Watchdog caseTimer(Budget budget) {
        long limit = caseDeadlineMillis * NANOS_PER_MILLI;
        ThreadMXBean threads = ManagementFactory.getThreadMXBean();
        long player = Thread.currentThread().getId();
        long used = threads.isCurrentThreadCpuTimeSupported() ? threads.getCurrentThreadCpuTime() : -1;
        LongSupplier left = () -> {
            long now = used < 0 ? -1 : threads.getThreadCpuTime(player);
            return now < 0 ? 0 : limit - (now - used);
        };
        long deadline = clock.nanoTime() + limit;
        return Watchdog.start(clock, deadline, deadline, left, budget::expire, NOTHING);
    }

    /** Runs case index; returns the run's status when this case ends the run (time_limit, memory_limit), else null. */
    private Status runCase(int index) {
        Case kase = cases.get(index);
        PlayerClassLoader loader = classes.newLoader();
        StackProbe probe = new StackProbe(loader, compilation.structure().loops());
        Budget budget = new Budget(kase.tickLimit(), Limits.CASE_STEP_LIMIT, probe, sampledMask);
        RunSession session = new RunSession(budget, output, kase.plot(), false);
        Invocation invocation = invocation(kase.call(), loader, session);
        synchronized (lock) {
            running = index;
        }
        current = budget;
        if (expired) {
            // expire() came after this case was announced but may have missed its budget.
            budget.expire();
        }
        Watchdog timer = caseTimer(budget);
        RunSession.Outcome outcome;
        try {
            outcome = session.run(invocation);
        } finally {
            timer.cancel();
        }
        Optional<BudgetStop.Reason> limit = budget.limitReached();
        session.seal();
        current = null;
        return judge(index, kase, session, budget, probe, invocation, outcome, limit);
    }

    /** What a case showed: [0] its completes failure, [k] check k's failure, null where it did not fail; stop: see judge. */
    private record Findings(String[] failed, Status stop) {
    }

    /** Whether the hidden case completed; if so, what each check says; then the case's part of the progress. */
    private Status judge(int index, Case kase, RunSession session, Budget budget, StackProbe probe, Invocation invocation, RunSession.Outcome outcome,
            Optional<BudgetStop.Reason> limit) {
        Findings found = findings("case " + index, kase, session, budget, probe, invocation, outcome, limit, true);
        String[] failed = found.failed();
        synchronized (lock) {
            running = -1;
            ended = index + 1;
            OpCounter ops = session.world().ops();
            compares += ops.compares();
            swaps += ops.swaps();
            probes += ops.probes();
            if (failed[0] != null) {
                if (failures[0] == null) {
                    failures[0] = failed[0];
                }
                skip(unjudged, notChecked(kase.label()));
            } else {
                boolean clean = true;
                for (int k = 1; k < failed.length; k++) {
                    if (failed[k] != null) {
                        clean = false;
                        if (failures[k] == null) {
                            failures[k] = failed[k];
                        }
                    }
                }
                if (clean) {
                    passedCases++;
                }
            }
        }
        return found.stop();
    }

    /**
     * Whether a case completed and, if so, what each check says, in plain words (rule R5); stop is the run's status
     * when the case ends the run (time_limit, memory_limit), else null. name: the case in a SpecError; hidden: whether
     * it is a hidden case, whose words then say so once the visible case was judged ({@link #lead}).
     */
    private Findings findings(String name, Case kase, RunSession session, Budget budget, StackProbe probe, Invocation invocation,
            RunSession.Outcome outcome, Optional<BudgetStop.Reason> limit, boolean hidden) {
        String label = kase.label();
        String failure = null;
        Status stop = null;
        CaseState.Thrown judged = null;
        switch (outcome.status()) {
            case TIME_LIMIT:
                if (expired) {
                    failure = stillRunning(label, hidden);
                    stop = Status.TIME_LIMIT;
                } else if (limit.isPresent() && limit.get() == BudgetStop.Reason.STEPS) {
                    failure = lead("Too slow", hidden) + " For " + label + " your code made more than " + grouped(Limits.CASE_STEP_LIMIT) + " engine calls." + LOOP_HINT;
                } else {
                    failure = lead("Too slow", hidden) + " For " + label + " your code ran longer than " + seconds(caseDeadlineMillis) + " seconds." + LOOP_HINT;
                }
                break;
            case MEMORY_LIMIT:
                failure = lead("Out of memory", hidden) + " For " + label + " your code used more memory than a run may.";
                stop = Status.MEMORY_LIMIT;
                break;
            case RUNTIME_ERROR:
                CaseState.Thrown thrown = describe(outcome.thrown());
                if (spec.judgesThrows() && outcome.thrown() instanceof Exception) {
                    judged = thrown;
                } else {
                    failure = lead("Runtime error", hidden) + " For " + label + " your code threw " + thrown.type()
                            + (thrown.message() == null || thrown.message().isEmpty() ? "" : " (" + thrown.message() + ")")
                            + (thrown.file() == null ? "" : " at line " + thrown.line() + " of " + thrown.file()) + ".";
                }
                break;
            case OK:
                if (!kase.call().isRun() && !invocation.returned) {
                    failure = lead("Out of ticks", hidden) + " For " + label + " your code used all " + grouped(kase.tickLimit()) + " ticks before " + kase.call().name()
                            + " returned.";
                }
                break;
            default:
                throw new IllegalStateException("a case cannot end as " + outcome.status());
        }
        String[] failed = new String[checks.size() + 1];
        failed[0] = failure;
        if (failure == null) {
            CaseState state = new CaseState(kase, session.world(), session.drone(), budget, probe, sampledApis, compilation.structure(),
                    invocation.returned, invocation.value, judged, invocation.args, session.folder().snapshot());
            for (int k = 0; k < checks.size(); k++) {
                Check check = checks.get(k);
                CheckResult result = new CheckResult();
                try {
                    check.body().judge(state, result);
                } catch (RuntimeException e) {
                    throw new SpecError("the check " + check.id() + " of " + spec.id() + " failed on " + name + ": " + e, e);
                }
                if (!result.passed()) {
                    failed[k + 1] = result.whole() ? result.detail() : message(check.category(), label, result.detail(), hidden);
                }
            }
        }
        if (!hidden && failure == null) {
            visibleTiles = anyFailed(failed) ? wrongTiles(kase, session) : null;
        }
        return new Findings(failed, stop);
    }

    private static boolean anyFailed(String[] failed) {
        for (String message : failed) {
            if (message != null) {
                return true;
            }
        }
        return false;
    }

    /** The visible field's tiles that differ from the spec's expected field, in reading order, capped; null when none or unknown. */
    private List<Envelope.WrongTile> wrongTiles(Case kase, RunSession session) {
        Crop[] goal = spec.expectedField(kase);
        int width = session.world().columns();
        int height = session.world().rows();
        if (goal == null || goal.length != width * height) {
            return null;
        }
        List<Envelope.WrongTile> wrong = new ArrayList<>();
        for (int y = 0; y < height && wrong.size() < Limits.MAX_WRONG_TILES; y++) {
            for (int x = 0; x < width && wrong.size() < Limits.MAX_WRONG_TILES; x++) {
                if (session.world().cropAt(x, y) != goal[y * width + x]) {
                    wrong.add(new Envelope.WrongTile(x, y, goal[y * width + x]));
                }
            }
        }
        return wrong.isEmpty() ? null : wrong;
    }

    /** The run stopped at this hidden case: it fails completes, and every check that has not failed did not judge it. */
    private void stopped(String[] failed, String[] skipped, Case kase, boolean wasRunning) {
        String label = kase.label();
        if (failed[0] == null) {
            failed[0] = wasRunning ? stillRunning(label, true) : lead("Too slow", true) + " Time ran out before " + label + " could be tested.";
        }
        skip(skipped, wasRunning ? notChecked(label) : lead("Not checked", true) + " Time ran out before " + label + " could be tested.");
    }

    private static void skip(String[] skipped, String reason) {
        for (int k = 1; k < skipped.length; k++) {
            if (skipped[k] == null) {
                skipped[k] = reason;
            }
        }
    }

    /**
     * A failure's first sentence: "Too slow." for the visible case or in a run with no visible case; "Too slow on another
     * hidden test." for a hidden case once the visible case was judged, since the island replays only the visible field.
     */
    private String lead(String category, boolean hidden) {
        return category + (hidden && visibleFailures != null ? " on another hidden test." : ".");
    }

    private String stillRunning(String label, boolean hidden) {
        return lead("Too slow", hidden) + " For " + label + " your code was still running when time ran out." + LOOP_HINT;
    }

    /** Why a check could not judge a hidden case that did not finish. */
    private String notChecked(String label) {
        return lead("Not checked", true) + " For " + label + " your code did not finish, so this check could not judge it.";
    }

    /** "Wrong result. For the ledger [2, 5] and target 5 your method returned 0; the right answer is 1." */
    private String message(String category, String label, String detail, boolean hidden) {
        return lead(category, hidden) + " For " + label + " " + detail + (detail.endsWith(".") ? "" : ".");
    }

    /** A failing check's message: the visible case's when it failed that check too, so the words match the replay. */
    private static String shownFirst(String[] shown, int k, String message) {
        return message == null || shown == null || shown[k] == null ? message : shown[k];
    }

    private Verdict verdict() {
        synchronized (lock) {
            return render(failures, unjudged);
        }
    }

    /** The verdict from these failures and unjudged reasons, with the ops so far. Call holding the lock. */
    private Verdict render(String[] failed, String[] skipped) {
        List<Verdict.CheckVerdict> list = new ArrayList<>(checks.size() + 1);
        String[] shown = visibleFailures;
        list.add(new Verdict.CheckVerdict(COMPLETES, failed[0] == null, cut(shownFirst(shown, 0, failed[0]))));
        for (int k = 1; k <= checks.size(); k++) {
            String message = failed[k] != null ? failed[k] : skipped[k];
            list.add(new Verdict.CheckVerdict(checks.get(k - 1).id(), message == null, cut(shownFirst(shown, k, message))));
        }
        return Verdict.of(list, seed, codeHash, new Verdict.Ops(compares, swaps, probes), new Verdict.Cases(passedCases, cases.size()));
    }

    private static String cut(String message) {
        return message == null ? null : JsonOut.cut(message, Limits.MAX_MESSAGE_CHARS);
    }

    /** 200,000: grouped by the engine, not by the host's locale. */
    private static String grouped(int value) {
        return String.format(Locale.ROOT, "%,d", value);
    }

    /** 250 milliseconds as "0.25". */
    private static String seconds(long millis) {
        return BigDecimal.valueOf(millis, MILLIS_SCALE).stripTrailingZeros().toPlainString();
    }

    /**
     * The exception, described without running player code: its class's simple name (final); its message
     * only when no player class overrides getMessage(), without the player loader's identity hash (a JDK
     * ClassCastException names the loader with it, and it differs between runs); its player file and
     * editor line only when none overrides getStackTrace().
     */
    private CaseState.Thrown describe(Throwable thrown) {
        Class<?> type = thrown.getClass();
        String message = overrides(type, GET_MESSAGE) ? null : PlayerClassLoader.withoutIdentity(thrown.getMessage());
        String file = null;
        Integer line = null;
        if (!overrides(type, GET_STACK_TRACE)) {
            Optional<StackTraceElement> frame = EntryPoint.playerFrame(thrown, classes.classNames());
            SourceMap map = frame.isEmpty() ? null : compilation.sourceMaps().get(frame.get().getFileName());
            if (map != null) {
                file = frame.get().getFileName();
                line = map.editorLine(frame.get().getLineNumber());
            }
        }
        return new CaseState.Thrown(type.getSimpleName(), message == null ? null : JsonOut.cut(message, Limits.MAX_MESSAGE_CHARS), file, line);
    }

    /** Whether a player class between type and Throwable declares the no-argument method name. */
    private static boolean overrides(Class<?> type, String name) {
        for (Class<?> c = type; c != null && c != Throwable.class; c = c.getSuperclass()) {
            if (!(c.getClassLoader() instanceof PlayerClassLoader)) {
                continue;
            }
            try {
                c.getDeclaredMethod(name);
                return true;
            } catch (NoSuchMethodException e) {
                // This player class does not declare it; look further up.
            }
        }
        return false;
    }

    /** What the case calls, on its own loader, with its arguments built from the case's session. */
    private Invocation invocation(Call call, PlayerClassLoader loader, RunSession session) {
        loader.attachFolder(session.folder());
        if (call.isRun()) {
            return new Invocation(EntryPoint.find(loader).orElseThrow(() -> new IllegalStateException("Strategy.run vanished between cases")), null,
                    null);
        }
        PlayerMethod method = method(loader, call).orElseThrow(() -> new IllegalStateException(call.signature() + " vanished between cases"));
        List<Call.Arg> args = call.args();
        Object[] values = new Object[args.size()];
        for (int i = 0; i < values.length; i++) {
            values[i] = argument(args.get(i), session);
        }
        return new Invocation(null, method, values);
    }

    private static Object argument(Call.Arg arg, RunSession session) {
        switch (arg.kind()) {
            case SHELF:
                return session.world().shelfHandle();
            case LEDGER:
                return session.world().ledgerHandle();
            case FARM:
                return session.world();
            case DRONE:
                return session.drone();
            case INT:
                return arg.intValue();
            case LONG:
                return arg.longValue();
            case BOOLEAN:
                return arg.booleanValue();
            case DOUBLE:
                return arg.doubleValue();
            case STRING:
                return arg.stringValue();
            case INT_ARRAY:
                return arg.intArray();
            case STRING_ARRAY:
                return arg.stringArray();
            case INT_GRID:
                return arg.intGrid();
            default:
                throw new IllegalStateException("no argument for " + arg.kind());
        }
    }

    /** The case's call as the session's program; it notes whether the call returned and what. */
    private static final class Invocation implements PlayerProgram {
        private final EntryPoint entry;
        private final PlayerMethod method;
        private final Object[] args;
        /** Written by the run's thread, read by the watchdog's (visibleCall): value first, then returned. */
        private volatile boolean returned;
        private volatile Object value;

        Invocation(EntryPoint entry, PlayerMethod method, Object[] args) {
            this.entry = entry;
            this.method = method;
            this.args = args;
        }

        @Override
        public void run(Drone drone, Farm farm) throws Throwable {
            if (entry != null) {
                entry.run(drone, farm);
            } else {
                value = method.invoke(args);
            }
            returned = true;
        }
    }
}
