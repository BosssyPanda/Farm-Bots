package farmbots.core;

import farmbots.api.Crop;
import java.io.PrintStream;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Deque;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.StringJoiner;

/**
 * Runs every engine path player code can reach once, on the calling thread, before any player code runs
 * (step 3 review outcome A2). A StackOverflowError inside a static initializer leaves that class unusable
 * for the rest of the JVM's life (NoClassDefFoundError), and the first call of an engine path also
 * initializes the JDK classes it needs (watch(double) initializes jdk.internal.math.FDBigInteger) and
 * links its string concatenations. Player code at the edge of its stack must never be the first to do
 * any of that, or every later call of that path fails, the engine's own envelope included.
 *
 * <p>The rehearsal is a scratch run with its own budget, plot and output. It calls every method of every
 * farmbots.api object a run hands out (the drone, the farm, and what their methods return, such as
 * tiles, the shelf and the ledger: its plot has both) with sample arguments, valid and refused, so a new
 * API method is rehearsed without a hand-kept list. Its budget carries a StackProbe that counts the
 * engine's own frames, so the hidden harness's sampling path (M1 step 4) has run too. Then it fills the
 * watch caps past their limit, prints past the output cap, throws each budget stop, runs a program and
 * renders envelopes.
 */
public final class Rehearsal {
    private static final String API_PACKAGE = "farmbots.api";
    private static final int PLOT_SIDE = 2;
    /** Shelf and ledger values: two items each, so the int samples 0 and 1 are valid indexes and -1 is refused. */
    private static final int LOW = 0;
    private static final int HIGH = 1;
    private static final int OUTPUT_BYTES = 8;
    private static final String SAMPLE = "rehearsal";
    /** A rendered verdict's shape, for the envelope a drill run writes. */
    private static final String VERDICT = "{\"passed\":true,\"checks\":[],\"seed\":0,\"codeHash\":\"rehearsal\",\"ops\":{},\"cases\":{}}";
    private static final int ONE_BYTE = 1;
    private static final int CONTROL_CHARACTER = 0x01;
    private static final int LONE_SURROGATE = 0xD800;
    private static final int OUTSIDE_BMP = 0x1F33E;

    private Rehearsal() {
    }

    /**
     * Rehearses on the calling thread: run it on the thread that will run player code, because some JDK
     * state (the buffers Double.toString uses, say) is per thread. Returns the API methods it called, such
     * as "Drone.move(Direction)". A call that refuses a sample is part of the rehearsal; an API method with a
     * parameter type the rehearsal has no samples for throws IllegalStateException, so it cannot go
     * unrehearsed.
     */
    public static List<String> run() {
        // The probe counts the rehearsal's own frames as player frames, and these loops cover the rehearsal's
        // methods that call the API, so its loop lookup (line numbers included) has run too.
        List<LoopRange> loops = List.of(new LoopRange(Rehearsal.class.getName(), "invoke", 1, Integer.MAX_VALUE, 1),
                new LoopRange(Rehearsal.class.getName(), "callApi", 1, Integer.MAX_VALUE, 2));
        Budget budget = new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT, new StackProbe(Rehearsal.class.getClassLoader(), loops));
        OutputCap output = new OutputCap(OUTPUT_BYTES);
        // Every data array holds values, so each read path that copies them has run; a ripe crop under the
        // drone's start makes the first harvest a successful one.
        Plot plot = Plot.of(PLOT_SIDE, PLOT_SIDE).withShelf(HIGH, LOW).withLedger(LOW, HIGH).withCrop(LOW, LOW, Crop.WHEAT, -Crop.WHEAT.growTicks())
                .withMoisture(LOW, HIGH, HIGH).withPrices(LOW, HIGH).withCropNames(SAMPLE).withMoistureReadings(HIGH).withGrid(new int[][] {{LOW, HIGH}});
        RunSession session = new RunSession(budget, output, plot, true);
        List<String> called = callApi(session);
        called = withFarm(called, budget, output);
        for (int i = 0; i <= Limits.MAX_WATCH_NAMES; i++) {
            session.drone().watch(SAMPLE + i, i);
        }
        print(output);
        stops();
        session.run((drone, farm) -> drone.scan());
        envelopes(session);
        return called;
    }

    /**
     * The player's own farm (farm mode) has the machines and the seasons an ordinary plot refuses, so its API objects are
     * rehearsed too, on a farm with everything unlocked, a ripe crop and a packs method; and its farm part is rendered.
     */
    private static List<String> withFarm(List<String> called, Budget budget, OutputCap output) {
        Plot farm = Plot.of(PLOT_SIDE, PLOT_SIDE).withLedger(LOW, HIGH).withFarmCrop(LOW, LOW, Crop.WHEAT, LOW).withMoisture(LOW, HIGH, HIGH);
        farm = farm.withFarm(new FarmSetup(LOW, new int[] {2 * Crop.WHEAT.growTicks(), LOW, LOW, LOW}, Set.of("crop:corn", "crop:carrot",
                "crop:pumpkin", "crop:sunflower", "machine:seed-hopper", "machine:sprinkler-post", "machine:row-cart", "machine:packing-press", "machine:bin-silo",
                "machine:crate-stacker", "machine:sorting-shelf", "machine:price-ledger", "machine:assembly-bench")));
        RunSession session = new RunSession(budget, output, farm, true);
        session.world().setPacker(crops -> crops);
        session.world().setTractors(row -> (drone, field) -> drone.harvest());
        List<String> all = new ArrayList<>(called);
        for (String signature : callApi(session)) {
            if (!all.contains(signature)) {
                all.add(signature);
            }
        }
        session.farmJson();
        Collections.sort(all);
        return all;
    }

    /** Every method of every API object reachable from the drone and the farm, each with every sample. */
    private static List<String> callApi(RunSession session) {
        List<String> called = new ArrayList<>();
        Deque<Object> pending = new ArrayDeque<>(List.of(session.drone(), session.world()));
        Set<Class<?>> seen = new HashSet<>();
        while (!pending.isEmpty()) {
            Object target = pending.removeFirst();
            if (!seen.add(target.getClass())) {
                continue;
            }
            called.add(target.toString() + ".toString()");
            for (Method method : apiMethods(target.getClass())) {
                called.add(signature(method));
                for (Object[] arguments : arguments(method.getParameterTypes())) {
                    Object result = invoke(method, target, arguments);
                    if (result != null && !apiInterfaces(result.getClass()).isEmpty()) {
                        pending.addLast(result);
                    }
                }
            }
        }
        return called;
    }

    private static List<Class<?>> apiInterfaces(Class<?> type) {
        List<Class<?>> interfaces = new ArrayList<>();
        for (Class<?> candidate : type.getInterfaces()) {
            if (candidate.getPackageName().equals(API_PACKAGE)) {
                interfaces.add(candidate);
            }
        }
        return interfaces;
    }

    /** The instance methods of the type's API interfaces, sorted by signature so the order never varies. */
    private static List<Method> apiMethods(Class<?> type) {
        List<Method> methods = new ArrayList<>();
        for (Class<?> api : apiInterfaces(type)) {
            for (Method method : api.getMethods()) {
                if (!Modifier.isStatic(method.getModifiers())) {
                    methods.add(method);
                }
            }
        }
        methods.sort((a, b) -> signature(a).compareTo(signature(b)));
        return methods;
    }

    /** Drone.watch(String, double). */
    private static String signature(Method method) {
        StringJoiner params = new StringJoiner(", ", "(", ")");
        for (Class<?> param : method.getParameterTypes()) {
            params.add(param.getSimpleName());
        }
        return method.getDeclaringClass().getSimpleName() + "." + method.getName() + params;
    }

    /** Every combination of the samples for the parameter types. */
    private static List<Object[]> arguments(Class<?>[] types) {
        List<Object[]> rows = new ArrayList<>();
        rows.add(new Object[0]);
        for (Class<?> type : types) {
            List<Object[]> longer = new ArrayList<>();
            for (Object[] row : rows) {
                for (Object sample : samples(type)) {
                    Object[] next = Arrays.copyOf(row, row.length + 1);
                    next[row.length] = sample;
                    longer.add(next);
                }
            }
            rows = longer;
        }
        return rows;
    }

    /**
     * Values for one parameter type, valid and refused. The doubles cover each path Double.toString has: an
     * exact value, a long fraction, a huge and a subnormal magnitude, a signed zero, NaN and an infinity.
     */
    private static List<Object> samples(Class<?> type) {
        List<Object> samples = new ArrayList<>();
        if (type == int.class) {
            samples.addAll(List.of(0, 1, -1));
        } else if (type == double.class) {
            samples.addAll(List.of(1.5, 0.1, 1.0E300, Double.MIN_VALUE, -0.0, Double.NaN, Double.POSITIVE_INFINITY));
        } else if (type == boolean.class) {
            samples.addAll(List.of(true, false));
        } else if (type == String.class) {
            samples.addAll(List.of(SAMPLE, "", longText()));
            samples.add(null);
        } else if (type.isEnum() && type.getPackageName().equals(API_PACKAGE)) {
            samples.addAll(Arrays.asList(type.getEnumConstants()));
            samples.add(null);
        } else {
            throw new IllegalStateException("the rehearsal has no sample values for " + type.getName() + "; add some");
        }
        return samples;
    }

    /** Longer than every text cap, with characters JSON must escape, a lone surrogate and a character outside the BMP. */
    private static String longText() {
        StringBuilder text = new StringBuilder();
        while (text.length() <= Limits.MAX_WATCH_VALUE_CHARS + Limits.MAX_WATCH_NAME_CHARS) {
            text.append("\"\\\n\t").append((char) CONTROL_CHARACTER).append((char) LONE_SURROGATE).appendCodePoint(OUTSIDE_BMP).append(' ');
        }
        return text.toString();
    }

    private static Object invoke(Method method, Object target, Object[] arguments) {
        try {
            return method.invoke(target, arguments);
        } catch (InvocationTargetException e) {
            if (e.getCause() instanceof RuntimeException) {
                // The call refused a sample (off the field, no crop, ...): that path is rehearsed too.
                return null;
            }
            throw new IllegalStateException("rehearsing " + signature(method) + " failed", e.getCause());
        } catch (IllegalAccessException e) {
            throw new IllegalStateException("the rehearsal cannot call " + signature(method), e);
        }
    }

    /** System.out's path: a PrintStream over an OutputCap, printing past the cap. */
    private static void print(OutputCap output) {
        PrintStream print = new PrintStream(output, true, StandardCharsets.UTF_8);
        print.println(SAMPLE);
        print.print(1.5);
        print.printf("%d %s%n", 1, SAMPLE);
        print.write(ONE_BYTE);
        print.flush();
        output.text();
        output.truncated();
    }

    /** Each budget stop, thrown and then rethrown as sticky, as a run throws them. */
    private static void stops() {
        Budget ticks = new Budget(1, 2);
        Budget steps = new Budget(1, 1);
        Budget time = new Budget(1, 1);
        time.expire();
        for (Budget budget : List.of(ticks, steps, time)) {
            for (int call = 0; call < 2; call++) {
                try {
                    budget.step();
                    budget.step();
                    budget.spendTicks(2);
                } catch (BudgetStop stop) {
                    // The rehearsed path ends here.
                }
            }
            budget.limitReached();
        }
    }

    /** What runs after a run: the snapshot, seal, the run part and the envelope shapes, rendered. */
    private static void envelopes(RunSession session) {
        Envelope.RunPart snapshot = session.snapshotPart();
        session.seal();
        Envelope.RunPart part = session.runPart(new Envelope.RuntimeError(SAMPLE, SAMPLE, null, null));
        new Envelope(Status.TIME_LIMIT, SAMPLE, SAMPLE, List.of(), snapshot, SAMPLE, 0).toJson();
        new Envelope(Status.RUNTIME_ERROR, SAMPLE, SAMPLE, List.of(Diagnostic.engine(SAMPLE, SAMPLE)), part, SAMPLE, 0).toJson();
        new Envelope(Status.OK, SAMPLE, SAMPLE, List.of(), null, VERDICT, SAMPLE, 0).toJson();
    }
}
