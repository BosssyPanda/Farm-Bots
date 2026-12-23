package farmbots.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.IntSupplier;

/**
 * Records the step debugger's trace (AGENTS.md 5.4, mode "debug"): the probes the engine put into the player's source
 * call {@link #accept} with one array each, {"enter", m}, {"exit"}, {"set"|"call"|"each", f, l, m, names, values},
 * {"test", f, l, m, names, values, q, answer}, {"ret", f, l, m, names, values, value}, {"init", f, l, m, name, value}
 * and {"r", q, value}. Each probe becomes at most one step, written as JSON at once: {f, l, d, m, k, v?, r?, t?, g?, e?, i}.
 * The variables a step changed (v) come from comparing the probe's values with the last ones this call frame had. The
 * trace stops at 20,000 steps, 1.5 MB or 10 s (more = true); the program itself runs on. One recorder, one visible case.
 */
public final class TraceRecorder implements Consumer<Object[]> {
    public static final int MAX_STEPS = 20_000;
    public static final int MAX_BYTES = 1_500_000;
    public static final long MAX_NANOS = 10_000_000_000L;
    private static final int MAX_VALUE_CHARS = 60;

    private static final class Frame {
        final Map<String, String> last = new HashMap<>();
    }

    private final IntSupplier frames;
    private final long start = System.nanoTime();
    private final List<String> steps = new ArrayList<>();
    private final List<Frame> stack = new ArrayList<>();
    private final List<String[]> pending = new ArrayList<>();
    private int bytes;
    private boolean more;
    private int lastFile;
    private int lastLine = 1;
    private String lastMethod = "run";
    private int lastDepth;
    private String rootMethod;

    /** frames reports how many frames the run has produced so far (RunSession.frameCount). */
    public TraceRecorder(IntSupplier frames) {
        this.frames = frames;
    }

    @Override
    public synchronized void accept(Object[] a) {
        String op = (String) a[0];
        switch (op) {
            case "enter":
                stack.add(new Frame());
                return;
            case "exit":
                if (!stack.isEmpty()) {
                    stack.remove(stack.size() - 1);
                }
                return;
            case "r":
                pending.add(new String[] {(String) a[1], format(a[2])});
                return;
            default:
                break;
        }
        if (full()) {
            more = true;
            pending.clear();
            return;
        }
        int f = (Integer) a[1];
        int l = (Integer) a[2];
        String m = (String) a[3];
        lastFile = f;
        lastLine = l;
        lastMethod = m;
        if (stack.isEmpty()) {
            stack.add(new Frame());
        }
        lastDepth = stack.size() - 1;
        if (rootMethod == null) {
            rootMethod = m;
        }
        Frame frame = stack.get(stack.size() - 1);
        StringBuilder out = new StringBuilder(160);
        String kind = op.equals("each") ? "test" : op.equals("init") || op.equals("assign") ? "set" : op.equals("ret") ? "return" : op;
        out.append("{\"f\":").append(f).append(",\"l\":").append(l).append(",\"d\":").append(stack.size() - 1).append(",\"m\":");
        JsonOut.string(out, m).append(",\"k\":\"").append(kind).append('"');
        Map<String, String> now = new HashMap<>();
        List<String[]> changed = new ArrayList<>();
        List<String> gone = new ArrayList<>();
        if (op.equals("init") || op.equals("assign")) {
            String name = (String) a[4];
            String to = format(a[5]);
            String was = frame.last.put(name, to);
            // a declaration is always a new variable, "starts at", even when an earlier round of a loop had one of that name
            changed.add(new String[] {name, to, op.equals("init") ? null : was});
            now.put(name, to);
        } else {
            String namesText = (String) a[4];
            int bar = namesText.indexOf('|');
            String readable = bar < 0 ? namesText : namesText.substring(0, bar);
            String[] names = readable.isEmpty() ? new String[0] : readable.split(",");
            Object[] values = (Object[]) a[5];
            for (int i = 0; i < names.length && i < values.length; i++) {
                String to = format(values[i]);
                now.put(names[i], to);
                String was = frame.last.get(names[i]);
                if (!to.equals(was)) {
                    changed.add(new String[] {names[i], to, was});
                    frame.last.put(names[i], to);
                }
            }
            if (bar >= 0) {
                // what a block that has ended took with it: the names this frame knew that are no longer in scope
                java.util.Set<String> scope = new java.util.HashSet<>(java.util.Arrays.asList(namesText.substring(bar + 1).split(",")));
                for (java.util.Iterator<String> it = frame.last.keySet().iterator(); it.hasNext();) {
                    String known = it.next();
                    if (!scope.contains(known)) {
                        gone.add(known);
                        it.remove();
                    }
                }
            }
        }
        if (!gone.isEmpty()) {
            out.append(",\"x\":[");
            for (int i = 0; i < gone.size(); i++) {
                JsonOut.string(out.append(i == 0 ? "" : ","), gone.get(i));
            }
            out.append(']');
        }
        if (!changed.isEmpty()) {
            out.append(",\"v\":[");
            for (int i = 0; i < changed.size(); i++) {
                String[] c = changed.get(i);
                out.append(i == 0 ? "" : ",").append("{\"n\":");
                JsonOut.string(out, c[0]).append(",\"to\":");
                JsonOut.string(out, c[1]);
                if (c[2] != null) {
                    out.append(",\"was\":");
                    JsonOut.string(out, c[2]);
                }
                out.append('}');
            }
            out.append(']');
        }
        if (!pending.isEmpty()) {
            out.append(",\"r\":[");
            for (int i = 0; i < pending.size(); i++) {
                out.append(i == 0 ? "" : ",").append("{\"q\":");
                JsonOut.string(out, pending.get(i)[0]).append(",\"a\":");
                JsonOut.string(out, pending.get(i)[1]).append('}');
            }
            out.append(']');
        }
        if (op.equals("test")) {
            String q = (String) a[6];
            boolean answer = (Boolean) a[7];
            out.append(",\"t\":{\"q\":");
            JsonOut.string(out, q).append(",\"as\":");
            JsonOut.string(out, substitute(q, now, pending)).append(",\"a\":").append(answer).append('}');
        } else if (op.equals("each")) {
            out.append(",\"t\":{\"q\":");
            JsonOut.string(out, (String) a[6]).append(",\"as\":");
            JsonOut.string(out, (String) a[6]).append(",\"a\":").append((Boolean) a[7]).append('}');
        } else if (op.equals("ret") && a.length > 6) {
            out.append(",\"g\":");
            JsonOut.string(out, format(a[6]));
        }
        pending.clear();
        out.append(",\"i\":").append(frames.getAsInt() - 1).append('}');
        add(out.toString());
    }

    private boolean full() {
        return more || steps.size() >= MAX_STEPS - 1 || bytes > MAX_BYTES - 400 || System.nanoTime() - start > MAX_NANOS;
    }

    private void add(String step) {
        if (full()) {
            more = true;
            return;
        }
        steps.add(step);
        bytes += step.length() + 1;
    }

    /** The question with the values in it: "x < 5" becomes "1 < 5"; a farm answer replaces the call it answers. */
    static String substitute(String q, Map<String, String> values, List<String[]> answers) {
        String text = q;
        List<String[]> byLength = new ArrayList<>(answers);
        byLength.sort((x, y) -> y[0].length() - x[0].length());
        for (String[] answer : byLength) {
            text = text.replace(answer[0], answer[1]);
        }
        List<String> names = new ArrayList<>(values.keySet());
        names.sort((x, y) -> y.length() - x.length());
        for (String name : names) {
            text = text.replaceAll("(?<![\\w.\"])" + java.util.regex.Pattern.quote(name) + "(?![\\w(\"])", java.util.regex.Matcher.quoteReplacement(values.get(name)));
        }
        return text;
    }

    /**
     * The end of the run: an "end" step, or a "stop" step carrying the error line at the line it stopped on. A cut trace gets
     * neither (more stays true): it never claims a finish the recording did not reach. A stop keeps the depth and the method of
     * the last probe (the frames unwind before the engine can ask), so the variables of the crashed method stay on the paper.
     */
    public synchronized void finish(String error, Integer errorFile, Integer errorLine) {
        pending.clear();
        if (full()) {
            more = true;
            return;
        }
        StringBuilder out = new StringBuilder(120);
        boolean stop = error != null;
        int f = stop && errorFile != null ? errorFile : lastFile;
        int l = stop && errorLine != null ? errorLine : lastLine;
        int depth = stop ? lastDepth : 0;
        String method = stop ? lastMethod : rootMethod == null ? lastMethod : rootMethod;
        out.append("{\"f\":").append(f).append(",\"l\":").append(l).append(",\"d\":").append(depth).append(",\"m\":");
        JsonOut.string(out, method).append(",\"k\":\"").append(stop ? "stop" : "end").append('"');
        if (stop) {
            out.append(",\"e\":");
            JsonOut.string(out, error);
        }
        out.append(",\"i\":").append(frames.getAsInt() - 1).append('}');
        steps.add(out.toString());
    }

    /** {"steps":[...],"more":bool} */
    public synchronized String json() {
        return "{\"steps\":[" + String.join(",", steps) + "],\"more\":" + more + "}";
    }

    public synchronized int stepCount() {
        return steps.size();
    }

    /** A value as Java prints it: arrays as {7, 8, 9}, an object as its class name, at most 60 letters. */
    public static String format(Object value) {
        StringBuilder out = new StringBuilder();
        append(out, value, 0);
        String text = out.toString();
        return text.length() > MAX_VALUE_CHARS ? text.substring(0, MAX_VALUE_CHARS - 1) + "\u2026" : text;
    }

    private static void append(StringBuilder out, Object value, int depth) {
        if (out.length() > MAX_VALUE_CHARS) {
            return;
        }
        if (value == null) {
            out.append("null");
        } else if (value.getClass().isArray()) {
            out.append('{');
            int n = java.lang.reflect.Array.getLength(value);
            for (int i = 0; i < n && out.length() <= MAX_VALUE_CHARS; i++) {
                out.append(i == 0 ? "" : ", ");
                append(out, java.lang.reflect.Array.get(value, i), depth + 1);
            }
            out.append('}');
        } else if (value instanceof Number || value instanceof Boolean || value instanceof Character || value instanceof CharSequence
                || value instanceof Enum<?>) {
            out.append(value);
        } else if (value instanceof java.util.Collection<?> list && value.getClass().getName().startsWith("java.util.")) {
            out.append('[');
            int i = 0;
            for (Object item : list) {
                if (out.length() > MAX_VALUE_CHARS) {
                    break;
                }
                out.append(i++ == 0 ? "" : ", ");
                append(out, item, depth + 1);
            }
            out.append(']');
        } else {
            String name = value.getClass().getSimpleName();
            out.append(name.isEmpty() ? value.getClass().getName() : name);
        }
    }
}
