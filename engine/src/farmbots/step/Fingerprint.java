package farmbots.step;

import farmbots.api.Crop;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.CaseState;
import farmbots.harness.Literals;
import farmbots.harness.Values;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * What a finished mini-case left behind, for the differential check of a lesson step (docs/design/u2-step-runs.md
 * section 3.4): the field's crops and moisture, the shelf and the ledger when the plot has them, the returned value,
 * the array arguments as the method left them, the counted operations, and the drone's last tile and the ticks spent.
 * The engine records the author's reference program's fingerprint, then compares the player's with it. Everything here
 * is the engine's own state or a copy: no player code runs, and the watch() history and stdout are never part of it.
 * {@link #diff} says the first difference in plain words.
 */
public final class Fingerprint {
    private final int width;
    private final int height;
    private final Crop[] crops;
    private final int[] moisture;
    private final int[] shelf;
    private final int[] ledger;
    private final Map<String, String> files;
    private final String returnType;
    private final Object returned;
    private final List<Object> arrays;
    private final int compares;
    private final int swaps;
    private final int probes;
    private final int x;
    private final int y;
    private final int ticks;

    private Fingerprint(CaseState state, String returnType) {
        this.width = state.width();
        this.height = state.height();
        this.crops = new Crop[width * height];
        this.moisture = new int[width * height];
        for (int row = 0; row < height; row++) {
            for (int column = 0; column < width; column++) {
                crops[row * width + column] = state.cropAt(column, row);
                moisture[row * width + column] = state.moistureAt(column, row);
            }
        }
        this.shelf = state.plot().hasShelf() ? state.shelf() : null;
        this.ledger = state.plot().hasLedger() ? state.ledger() : null;
        this.files = state.plot().hasFiles() ? state.files() : null;
        this.returnType = returnType;
        this.returned = state.call().isRun() || returnType.equals("void") ? null : returned(state, returnType);
        this.arrays = new ArrayList<>();
        List<Call.Arg> args = state.call().args();
        for (int i = 0; i < args.size(); i++) {
            switch (args.get(i).kind()) {
                case INT_ARRAY:
                    arrays.add(state.argumentIntArray(i));
                    break;
                case STRING_ARRAY:
                    arrays.add(state.argumentStringArray(i));
                    break;
                case INT_GRID:
                    arrays.add(state.argumentIntGrid(i));
                    break;
                default:
                    arrays.add(null);
                    break;
            }
        }
        this.compares = state.compares();
        this.swaps = state.swaps();
        this.probes = state.probes();
        this.x = state.droneX();
        this.y = state.droneY();
        this.ticks = state.ticks();
    }

    /** The crops of the field this fingerprint holds, row by row (index y * width + x); a copy. */
    public Crop[] crops() {
        return crops.clone();
    }

    /** The fingerprint of a finished case; returnType is the called method's declared type ("void" for Strategy.run). */
    public static Fingerprint of(CaseState state, String returnType) {
        return new Fingerprint(state, returnType);
    }

    /**
     * What identifies the case, whatever its label: its field, data arrays and call with its arguments. Two cases with
     * one signature are one case, so the recorded fingerprints cannot clash.
     */
    public static String signature(CaseState state) {
        return signature(state.plot(), state.call());
    }

    /** {@link #signature(CaseState)} from the case's plot and call, before it runs. */
    public static String signature(Plot plot, Call call) {
        StringBuilder out = new StringBuilder();
        out.append(plot.width()).append('x').append(plot.height()).append(';');
        for (int row = 0; row < plot.height(); row++) {
            for (int column = 0; column < plot.width(); column++) {
                out.append(plot.cropAt(column, row).ordinal()).append(',').append(plot.plantedAt(column, row)).append(',')
                        .append(plot.moistureAt(column, row)).append(';');
            }
        }
        out.append(Arrays.toString(plot.moistureReadings())).append(';');
        if (plot.hasShelf()) {
            out.append("shelf").append(Arrays.toString(plot.shelf())).append(';');
        }
        if (plot.hasLedger()) {
            out.append("ledger").append(Arrays.toString(plot.ledger())).append(';');
        }
        if (plot.hasFiles()) {
            out.append("files").append(plot.files()).append(';');
        }
        out.append(call.name());
        for (Call.Arg arg : call.args()) {
            out.append('|').append(Literals.argument(arg));
        }
        return out.toString();
    }

    private static Object returned(CaseState state, String type) {
        switch (type) {
            case "int":
                return state.returnedInt();
            case "long":
                return state.returnedLong();
            case "boolean":
                return state.returnedBoolean();
            case "double":
                return state.returnedDouble();
            case "String":
                return state.returnedString();
            case "int[]":
                return state.returnedIntArray();
            case "String[]":
                return state.returnedStringArray();
            case "int[][]":
                return state.returnedIntGrid();
            default:
                throw new IllegalStateException("a step cannot compare a returned " + type);
        }
    }

    /** The first difference in the fixed order of the design: return, field, moisture, shelf, ledger, arguments, ops, position, ticks. */
    public static Optional<String> diff(Fingerprint goal, Fingerprint mine, StepDef.Ops ops, boolean position, boolean ticks) {
        Objects.requireNonNull(goal, "goal");
        Objects.requireNonNull(mine, "mine");
        if (!sameValue(goal.returned, mine.returned)) {
            return Optional.of("your method returned " + shown(mine) + "; the right answer is " + shown(goal));
        }
        for (int row = 0; row < goal.height; row++) {
            for (int column = 0; column < goal.width; column++) {
                Crop want = goal.crops[row * goal.width + column];
                Crop have = mine.crops[row * goal.width + column];
                if (want != have) {
                    String where = Values.tile(column, row);
                    if (have == Crop.NONE) {
                        return Optional.of("your code left " + where + " empty; the goal has " + Values.crop(want) + " there");
                    }
                    if (want == Crop.NONE) {
                        return Optional.of("your code left " + Values.crop(have) + " at " + where + "; the goal leaves it empty");
                    }
                    return Optional.of("your code left " + Values.crop(have) + " at " + where + "; the goal has " + Values.crop(want) + " there");
                }
            }
        }
        for (int row = 0; row < goal.height; row++) {
            for (int column = 0; column < goal.width; column++) {
                int want = goal.moisture[row * goal.width + column];
                int have = mine.moisture[row * goal.width + column];
                if (want != have) {
                    return Optional.of("the moisture at " + Values.tile(column, row) + " ended as " + have + "; the goal has " + want);
                }
            }
        }
        if (!Arrays.equals(goal.shelf, mine.shelf)) {
            return Optional.of("your shelf ended as " + Values.list(mine.shelf) + "; the goal is " + Values.list(goal.shelf));
        }
        if (!Arrays.equals(goal.ledger, mine.ledger)) {
            return Optional.of("your ledger ended as " + Values.list(mine.ledger) + "; the goal is " + Values.list(goal.ledger));
        }
        if (goal.files != null) {
            Optional<String> fileDiff = fileDiff(goal.files, mine.files);
            if (fileDiff.isPresent()) {
                return fileDiff;
            }
        }
        List<Integer> kept = new ArrayList<>();
        for (int i = 0; i < goal.arrays.size(); i++) {
            if (goal.arrays.get(i) != null) {
                kept.add(i);
            }
        }
        for (int i : kept) {
            if (!sameValue(goal.arrays.get(i), mine.arrays.get(i))) {
                String which = kept.size() == 1 ? "the array you were given" : "argument " + (i + 1);
                return Optional.of(which + " ended as " + show(mine.arrays.get(i)) + "; the goal is " + show(goal.arrays.get(i)));
            }
        }
        if (ops != StepDef.Ops.IGNORE) {
            Optional<String> counted = counted("compares", goal.compares, mine.compares, ops);
            if (counted.isEmpty()) {
                counted = counted("swaps", goal.swaps, mine.swaps, ops);
            }
            if (counted.isEmpty()) {
                counted = counted("probes", goal.probes, mine.probes, ops);
            }
            if (counted.isPresent()) {
                return counted;
            }
        }
        if (position && (goal.x != mine.x || goal.y != mine.y)) {
            return Optional.of("your drone ended at " + Values.tile(mine.x, mine.y) + "; the goal ends at " + Values.tile(goal.x, goal.y));
        }
        if (ticks && goal.ticks != mine.ticks) {
            return Optional.of("your code took " + Values.count(mine.ticks, "tick", "ticks") + "; the goal takes " + goal.ticks);
        }
        return Optional.empty();
    }

    /** The first file, by name, whose text differs: the goal's folder against the player's, in words. */
    private static Optional<String> fileDiff(Map<String, String> goal, Map<String, String> mine) {
        java.util.TreeSet<String> names = new java.util.TreeSet<>(goal.keySet());
        names.addAll(mine.keySet());
        for (String name : names) {
            String want = goal.get(name);
            String have = mine.get(name);
            if (!Objects.equals(want, have)) {
                if (have == null) {
                    return Optional.of("your code did not make the file " + name + "; the goal ends with it holding " + lines(want));
                }
                if (want == null) {
                    return Optional.of("your code made the file " + name + ", which the goal does not make");
                }
                if (lines(have).equals(lines(want))) {
                    // the lists read the same: only the end of the last line differs
                    return Optional.of("the file " + name + (want.endsWith("\n") ? " has the right lines, but no line break at the end; write \\n after the last one"
                            : " has the right lines, and a line break at the end that the goal does not have"));
                }
                return Optional.of("the file " + name + " ended holding " + lines(have) + "; the goal is " + lines(want));
            }
        }
        return Optional.empty();
    }

    /** A file's text as its lines in quotes, or "no lines". */
    private static String lines(String text) {
        if (text.isEmpty()) {
            return "no lines";
        }
        String body = text.endsWith("\n") ? text.substring(0, text.length() - 1) : text;
        return Values.strings(body.split("\n", -1));
    }

    private static Optional<String> counted(String what, int goal, int mine, StepDef.Ops ops) {
        String noun = what.substring(0, what.length() - 1);
        String name = mine == 1 ? noun : what;
        if (ops == StepDef.Ops.EQUAL && mine != goal) {
            return Optional.of("your code made " + mine + " " + name + "; the goal makes " + goal);
        }
        if (ops == StepDef.Ops.AT_MOST && mine > goal) {
            return Optional.of("your code made " + mine + " " + name + "; the goal allows at most " + goal);
        }
        return Optional.empty();
    }

    private static String shown(Fingerprint print) {
        return Literals.returned(print.returnType, print.returned);
    }

    private static String show(Object array) {
        if (array instanceof int[]) {
            return Values.list((int[]) array);
        }
        if (array instanceof String[]) {
            return Values.strings((String[]) array);
        }
        return Values.grid((int[][]) array);
    }

    private static boolean sameValue(Object a, Object b) {
        if (a instanceof Double && b instanceof Double) {
            return Double.compare((Double) a, (Double) b) == 0;
        }
        return Objects.deepEquals(a, b);
    }
}
