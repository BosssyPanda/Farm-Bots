package farmbots.step;

import farmbots.api.Crop;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Literals;
import farmbots.verify.StructureRules;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * The generic mini-case generator of a lesson step (docs/design/u2-step-runs.md section 1.4): no Java per step. The
 * recipe is the step's {@code cases} JSON, cut to what Home Farm's steps need: a call (Strategy.run, or a method with
 * int, boolean, String, int[] or int[][] arguments), a plot (width, height, crops, per-tile moisture, moisture
 * readings), a tick limit and cases pinned at index 1 or 2. Ranges are inclusive; the draw order is fixed (width,
 * height, then per tile in row-major order the planting, the crop and its ripeness, then moisture, then the
 * readings, then each argument), so a seed gives the same case in any JVM. The generator reads only what
 * scripts/content/steps.mjs already validated; anything else in the recipe is a {@link StepError}.
 */
final class CaseSpecs {
    static final int DEFAULT_TICK_LIMIT = 600;
    private static final int UNIT = 1000;

    private final boolean run;
    private final String method;
    private final List<String> params;
    private final String returns;
    private final List<Map<?, ?>> argSpecs;
    private final Map<?, ?> plot;
    private final int tickLimit;
    private final Map<?, ?> pinned;

    CaseSpecs(Map<?, ?> cases) {
        Map<?, ?> call = object(cases.get("call"), "cases.call");
        this.run = Boolean.TRUE.equals(call.get("run"));
        this.method = run ? "run" : text(call.get("method"), "cases.call.method");
        this.params = run ? List.of() : strings(call.get("params"), "cases.call.params");
        this.returns = run ? "void" : text(call.get("returns"), "cases.call.returns");
        this.argSpecs = new ArrayList<>();
        if (!run) {
            for (Object arg : list(call.get("args"), "cases.call.args")) {
                argSpecs.add(object(arg, "cases.call.args"));
            }
            if (argSpecs.size() != params.size()) {
                throw new StepError("cases.call.args needs one spec per param");
            }
        }
        this.plot = object(cases.get("plot"), "cases.plot");
        Object limit = cases.get("tickLimit");
        this.tickLimit = limit == null ? DEFAULT_TICK_LIMIT : whole(limit, "cases.tickLimit");
        Object pins = cases.get("pinned");
        this.pinned = pins == null ? Map.of() : object(pins, "cases.pinned");
    }

    /** Whether the case calls Strategy.run (else a method named {@link #method()}). */
    boolean isRun() {
        return run;
    }

    String method() {
        return method;
    }

    List<String> params() {
        return params;
    }

    /** The called method's return type, "void" for Strategy.run. */
    String returns() {
        return returns;
    }

    /** The HARNESS requiresMethod rule that declares the method the cases call; none for Strategy.run. */
    List<StructureRules.Rule> structureRules() {
        if (run) {
            return List.of();
        }
        return List.of(StructureRules.requiresMethod(method, params, returns, StructureRules.Caller.HARNESS));
    }

    /** The case with this index, drawn only from rng; index 1 and 2 may be pinned. */
    Case make(CaseRng rng, int index) {
        Map<?, ?> pin = pinned.get(Integer.toString(index)) == null ? Map.of() : object(pinned.get(Integer.toString(index)), "cases.pinned");
        Map<?, ?> overrides = pin.get("plot") == null ? Map.of() : object(pin.get("plot"), "cases.pinned.plot");
        int width = range(overrides.containsKey("width") ? overrides.get("width") : plot.get("width"), rng, "width");
        int height = range(overrides.containsKey("height") ? overrides.get("height") : plot.get("height"), rng, "height");
        Plot field = Plot.of(width, height);
        Object cropSpec = overrides.containsKey("crops") ? overrides.get("crops") : plot.get("crops");
        if (cropSpec != null) {
            field = plant(field, object(cropSpec, "cases.plot.crops"), rng, width, height);
        }
        Object moisture = overrides.containsKey("moisture") ? overrides.get("moisture") : plot.get("moisture");
        if (moisture != null) {
            for (int y = 0; y < height; y++) {
                for (int x = 0; x < width; x++) {
                    field = field.withMoisture(x, y, range(moisture, rng, "moisture"));
                }
            }
        }
        Object readings = overrides.containsKey("moistureReadings") ? overrides.get("moistureReadings") : plot.get("moistureReadings");
        if (readings != null) {
            Map<?, ?> spec = object(readings, "cases.plot.moistureReadings");
            field = field.withMoistureReadings(ints(spec, rng, "length"));
        }
        Object fileSpec = overrides.containsKey("files") ? overrides.get("files") : plot.get("files");
        if (fileSpec != null) {
            field = files(field, object(fileSpec, "cases.plot.files"), rng);
        }
        if (run) {
            return new Case("the " + width + " by " + height + " field", field, Call.run(), tickLimit);
        }
        Object pinnedArgs = pin.get("args");
        List<Call.Arg> args = new ArrayList<>();
        for (int i = 0; i < params.size(); i++) {
            args.add(pinnedArgs == null ? draw(params.get(i), argSpecs.get(i), rng) : literal(params.get(i), list(pinnedArgs, "cases.pinned.args").get(i)));
        }
        List<String> shown = new ArrayList<>();
        for (Call.Arg arg : args) {
            shown.add(Literals.argument(arg));
        }
        return new Case(method + "(" + String.join(", ", shown) + ")", field, Call.method(method, args.toArray(new Call.Arg[0])), tickLimit);
    }

    /**
     * The Archive folder's starting files (docs/content/files.md): each name maps to its lines, or to {oneOf: [lines, lines]},
     * where one of the line lists is drawn (one draw per oneOf, files in name order). A file with lines holds each line plus a
     * line break; a file with no lines is empty.
     */
    private static Plot files(Plot field, Map<?, ?> spec, CaseRng rng) {
        List<String> names = new ArrayList<>();
        for (Object name : spec.keySet()) {
            names.add(text(name, "a file name"));
        }
        java.util.Collections.sort(names);
        Plot out = field;
        for (String name : names) {
            Object value = spec.get(name);
            List<?> lines;
            if (value instanceof Map) {
                List<?> options = list(((Map<?, ?>) value).get("oneOf"), "cases.plot.files." + name + ".oneOf");
                lines = list(options.get(rng.nextInt(options.size())), "cases.plot.files." + name + " option");
            } else {
                lines = list(value, "cases.plot.files." + name);
            }
            StringBuilder body = new StringBuilder();
            for (Object line : lines) {
                body.append(text(line, "a file line")).append('\n');
            }
            out = out.withFile(name, body.toString());
        }
        return out;
    }

    private static Plot plant(Plot field, Map<?, ?> spec, CaseRng rng, int width, int height) {
        double density = number(spec.get("density"), "crops.density");
        double ripe = number(spec.get("ripe"), "crops.ripe");
        List<String> kinds = strings(spec.get("kinds"), "crops.kinds");
        Plot out = field;
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                if (rng.nextInt(UNIT) >= (int) Math.round(density * UNIT)) {
                    continue;
                }
                Crop crop = crop(kinds.get(rng.nextInt(kinds.size())));
                boolean isRipe = rng.nextInt(UNIT) < (int) Math.round(ripe * UNIT);
                out = out.withCrop(x, y, crop, isRipe ? -crop.growTicks() : 0);
            }
        }
        return out;
    }

    private static Crop crop(String name) {
        try {
            Crop crop = Crop.valueOf(name);
            if (crop == Crop.NONE) {
                throw new StepError("a step's crops are real crops, not NONE");
            }
            return crop;
        } catch (IllegalArgumentException e) {
            throw new StepError("no crop named " + name, e);
        }
    }

    private static int[] ints(Map<?, ?> spec, CaseRng rng, String lengthKey) {
        int length = range(spec.get(lengthKey), rng, lengthKey);
        int[] values = new int[length];
        for (int i = 0; i < length; i++) {
            values[i] = rng.nextInt(whole(spec.get("min"), "min"), whole(spec.get("max"), "max") + 1);
        }
        return values;
    }

    private static Call.Arg draw(String type, Map<?, ?> spec, CaseRng rng) {
        switch (type) {
            case "int":
                return Call.of(rng.nextInt(whole(spec.get("min"), "min"), whole(spec.get("max"), "max") + 1));
            case "boolean":
                return Call.of(rng.nextBoolean());
            case "String": {
                List<String> pool = strings(spec.get("pool"), "pool");
                return Call.of(pool.get(rng.nextInt(pool.size())));
            }
            case "int[]":
                return Call.of(ints(spec, rng, "length"));
            case "int[][]": {
                int rows = range(spec.get("rows"), rng, "rows");
                int cols = range(spec.get("cols"), rng, "cols");
                int[][] grid = new int[rows][cols];
                for (int r = 0; r < rows; r++) {
                    for (int c = 0; c < cols; c++) {
                        grid[r][c] = rng.nextInt(whole(spec.get("min"), "min"), whole(spec.get("max"), "max") + 1);
                    }
                }
                return Call.of(grid);
            }
            default:
                throw new StepError("a step's argument is int, boolean, String, int[] or int[][], not " + type);
        }
    }

    private static Call.Arg literal(String type, Object value) {
        switch (type) {
            case "int":
                return Call.of(whole(value, "a pinned int"));
            case "boolean":
                return Call.of(Boolean.TRUE.equals(value));
            case "String":
                return Call.of(text(value, "a pinned String"));
            case "int[]": {
                List<?> items = list(value, "a pinned int[]");
                int[] values = new int[items.size()];
                for (int i = 0; i < values.length; i++) {
                    values[i] = whole(items.get(i), "a pinned int[] entry");
                }
                return Call.of(values);
            }
            case "int[][]": {
                List<?> rows = list(value, "a pinned int[][]");
                int[][] grid = new int[rows.size()][];
                for (int r = 0; r < grid.length; r++) {
                    List<?> row = list(rows.get(r), "a pinned int[][] row");
                    grid[r] = new int[row.size()];
                    for (int c = 0; c < row.size(); c++) {
                        grid[r][c] = whole(row.get(c), "a pinned int[][] entry");
                    }
                }
                return Call.of(grid);
            }
            default:
                throw new StepError("a step's argument is int, boolean, String, int[] or int[][], not " + type);
        }
    }

    /** A whole number, or an inclusive [min, max] pair drawn from rng (a pair always draws, so the order of draws stays fixed). */
    private static int range(Object value, CaseRng rng, String what) {
        if (value instanceof List) {
            List<?> pair = (List<?>) value;
            if (pair.size() != 2) {
                throw new StepError(what + " must be a number or a [min, max] pair");
            }
            return rng.nextInt(whole(pair.get(0), what), whole(pair.get(1), what) + 1);
        }
        return whole(value, what);
    }

    private static int whole(Object value, String what) {
        if (!(value instanceof Long)) {
            throw new StepError(what + " must be a whole number");
        }
        return Math.toIntExact((Long) value);
    }

    private static double number(Object value, String what) {
        if (value instanceof Long) {
            return (Long) value;
        }
        if (value instanceof Double) {
            return (Double) value;
        }
        throw new StepError(what + " must be a number");
    }

    private static Map<?, ?> object(Object value, String what) {
        if (!(value instanceof Map)) {
            throw new StepError(what + " must be a JSON object");
        }
        return (Map<?, ?>) value;
    }

    private static List<?> list(Object value, String what) {
        if (!(value instanceof List)) {
            throw new StepError(what + " must be a list");
        }
        return (List<?>) value;
    }

    private static String text(Object value, String what) {
        if (!(value instanceof String)) {
            throw new StepError(what + " must be a string");
        }
        return (String) value;
    }

    private static List<String> strings(Object value, String what) {
        List<String> out = new ArrayList<>();
        for (Object item : list(value, what)) {
            out.add(text(item, what));
        }
        return out;
    }

    /** The recipe as a plain map (tests). */
    Map<String, Object> summary() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("run", run);
        out.put("method", method);
        out.put("params", params);
        out.put("returns", returns);
        out.put("tickLimit", tickLimit);
        return out;
    }
}
