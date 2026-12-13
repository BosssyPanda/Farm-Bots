package s3spike;

import com.sun.jdi.AbsentInformationException;
import com.sun.jdi.ArrayReference;
import com.sun.jdi.ArrayType;
import com.sun.jdi.BooleanValue;
import com.sun.jdi.ByteValue;
import com.sun.jdi.CharValue;
import com.sun.jdi.ClassType;
import com.sun.jdi.DoubleValue;
import com.sun.jdi.Field;
import com.sun.jdi.FloatValue;
import com.sun.jdi.IntegerValue;
import com.sun.jdi.LocalVariable;
import com.sun.jdi.Location;
import com.sun.jdi.LongValue;
import com.sun.jdi.Method;
import com.sun.jdi.ObjectReference;
import com.sun.jdi.PrimitiveValue;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.ShortValue;
import com.sun.jdi.StackFrame;
import com.sun.jdi.StringReference;
import com.sun.jdi.ThreadReference;
import com.sun.jdi.Value;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Turns each stop into one recording event: line, method, player-frame depth and the visible state,
 * delta-encoded against what a decoder already holds ({@link #envs}, {@link #orders} and {@link #heap}
 * mirror the decoder exactly; README, "Recording format").
 *
 * <p>Read modes. {@code all}: at every stop, ask JDI for the visible variables and read every
 * value, array and object again. {@code lazy}: read only what the class-file facts say can have
 * changed since it was last read (locals stored by the last line executed in that frame; heap
 * contents only after a line that stores to an array, a field or a static, or calls a method).
 * Both modes must produce byte-identical recordings; the spike checks that.
 */
final class Tracer {
    static final int MAX_ELEMENTS = 64;
    static final int MAX_OUTPUT_CHARS = 16 * 1024;

    private final Map<String, ClassInfo> classInfos;
    private final String reads;
    private final boolean lazy;

    private final StringBuilder events = new StringBuilder(1 << 16);
    private int eventCount;
    private int steps;
    private final Map<Method, Integer> methodIds = new HashMap<>();
    private final StringBuilder methodTable = new StringBuilder();

    private final List<Map<String, String>> envs = new ArrayList<>();
    private final List<List<String>> orders = new ArrayList<>();
    private int previousDepth;
    private final Map<Long, Known> heap = new HashMap<>();

    private final List<Frame> frames = new ArrayList<>();
    private long heapVersion;
    private Method previousMethod;
    private ClassInfo.MethodInfo previousInfo;
    private int previousLine;

    private final Map<ReferenceType, Boolean> playerTypes = new HashMap<>();
    private final Map<ReferenceType, List<Field>> instanceFields = new HashMap<>();
    private final Map<ReferenceType, Statics> statics = new HashMap<>();
    private final Map<Method, ClassInfo.MethodInfo> methodInfos = new HashMap<>();
    private final Map<Method, List<LocalVariable>> jdiVariables = new HashMap<>();

    private final Map<Long, Integer> expandedAt = new HashMap<>();
    private final Map<Long, String> heapDelta = new LinkedHashMap<>();

    private final StringBuilder pendingOut = new StringBuilder();
    private final StringBuilder pendingErr = new StringBuilder();
    private int outputChars;
    private boolean outputTruncated;

    /** Counters for the summary: how many JDWP reads each kind of state needed. */
    long frameReads;
    long localReads;
    long localSlotsRead;
    long thisReads;
    long arrayReads;
    long objectReads;
    long staticReads;

    /** What the decoder knows about one array or object, plus the values last read for it. */
    private static final class Known {
        String[] elements;
        List<Value> elementValues;
        boolean leafElements;
        Map<String, String> fields;
        Map<Field, Value> fieldValues;
        long version = -1;
    }

    /** One player frame as of its last stop. */
    private static final class Frame {
        final Method method;
        final ClassInfo.MethodInfo info;
        final List<LocalVariable> variables;
        int line;
        boolean[] visible;
        Value[] values;
        ObjectReference self;

        Frame(Method method, ClassInfo.MethodInfo info, List<LocalVariable> variables) {
            this.method = method;
            this.info = info;
            this.variables = variables;
            if (variables != null) {
                this.visible = new boolean[variables.size()];
                this.values = new Value[variables.size()];
            }
        }
    }

    private static final class Statics {
        final List<Field> fields;
        Map<Field, Value> values;
        long version = -1;

        Statics(List<Field> fields) {
            this.fields = fields;
        }
    }

    Tracer(Map<String, ClassInfo> classInfos, String reads) {
        this.classInfos = classInfos;
        this.reads = reads;
        this.lazy = reads.equals("lazy");
    }

    int steps() {
        return steps;
    }

    boolean outputTruncated() {
        return outputTruncated;
    }

    void output(boolean stderr, String text) {
        int room = MAX_OUTPUT_CHARS - outputChars;
        if (room <= 0) {
            outputTruncated = outputTruncated || !text.isEmpty();
            return;
        }
        String kept = text.length() <= room ? text : text.substring(0, room);
        outputTruncated = outputTruncated || kept.length() < text.length();
        outputChars += kept.length();
        (stderr ? pendingErr : pendingOut).append(kept);
    }

    void flushOutput() {
        if (pendingOut.length() > 0) {
            beginEvent().append("{\"out\":");
            Json.string(events, pendingOut.toString()).append('}');
            pendingOut.setLength(0);
        }
        if (pendingErr.length() > 0) {
            beginEvent().append("{\"err\":");
            Json.string(events, pendingErr.toString()).append('}');
            pendingErr.setLength(0);
        }
    }

    /** Records one stop of a suspended thread. */
    void step(ThreadReference thread, Location location) throws Exception {
        flushOutput();
        Method method = location.method();
        int line = location.lineNumber();
        if (reads.equals("none") || reads.equals("frames")) {
            int depth = reads.equals("none") ? 1 : thread.frames().size();
            writeStep(line, methodId(method), depth, List.of(), List.of());
            return;
        }
        int bci = (int) location.codeIndex();
        ClassInfo.MethodInfo info = infoFor(method);
        if (previousMethod != null && (previousInfo == null || previousInfo.line(previousLine).writesHeap)) {
            heapVersion++;
        }
        expandedAt.clear();
        heapDelta.clear();
        stepTop = null;

        // Same frame as the previous stop, with no call, return or throw in between: depth is unchanged.
        boolean certain = lazy && info != null && method.equals(previousMethod) && previousInfo != null
                && !previousInfo.line(previousLine).callsOrExits && bci != 0 && !info.handlerStarts.get(bci);
        List<StackFrame> stack = null;
        int depth;
        if (certain) {
            depth = previousDepth;
        } else {
            stack = thread.frames();
            frameReads++;
            depth = 0;
            for (StackFrame frame : stack) {
                if (isPlayer(frame.location().declaringType())) {
                    depth++;
                }
            }
            depth = Math.max(depth, 1);
        }
        boolean continued = certain || (lazy && depth <= frames.size() && frames.get(depth - 1) != null
                && frames.get(depth - 1).method.equals(method) && bci != 0);
        while (frames.size() > depth) {
            frames.remove(frames.size() - 1);
        }
        while (frames.size() < depth) {
            frames.add(null);
        }
        if (!continued) {
            frames.set(depth - 1, new Frame(method, info, info == null ? null : variablesFor(method, info)));
        }
        Frame frame = frames.get(depth - 1);

        List<String> names = new ArrayList<>();
        List<String> values = new ArrayList<>();
        if (!method.isStatic()) {
            if (frame.self == null || !lazy) {
                frame.self = top(thread, stack).thisObject();
                thisReads++;
            }
            names.add("this");
            values.add(encode(frame.self, 0));
        }
        if (lazy && frame.variables != null) {
            readLocalsLazily(thread, stack, frame, bci, names, values);
        } else {
            StackFrame top = top(thread, stack);
            List<LocalVariable> variables = top.visibleVariables();
            Collections.sort(variables); // by slot: declaration order among the visible ones
            if (!variables.isEmpty()) {
                Map<LocalVariable, Value> read = top.getValues(variables);
                localReads++;
                localSlotsRead += variables.size();
                for (LocalVariable variable : variables) {
                    names.add(variable.name());
                    values.add(encode(read.get(variable), 0));
                }
            }
        }
        ReferenceType declaring = method.declaringType();
        Statics cache = staticsOf(declaring);
        if (!cache.fields.isEmpty()) {
            if (!lazy || cache.version != heapVersion) {
                cache.values = declaring.getValues(cache.fields);
                cache.version = heapVersion;
                staticReads++;
            }
            for (Field field : cache.fields) {
                names.add(declaring.name() + "." + field.name());
                values.add(encode(cache.values.get(field), 0));
            }
        }
        frame.line = line;
        previousMethod = method;
        previousInfo = info;
        previousLine = line;
        writeStep(line, methodId(method), depth, names, values);
    }

    /** The thread's top frame, fetched at most once per stop. */
    private StackFrame top(ThreadReference thread, List<StackFrame> stack) throws Exception {
        if (stack != null) {
            return stack.get(0);
        }
        if (stepTop == null) {
            stepTop = thread.frame(0);
            frameReads++;
        }
        return stepTop;
    }

    private StackFrame stepTop;

    private void readLocalsLazily(ThreadReference thread, List<StackFrame> stack, Frame frame, int bci, List<String> names, List<String> values)
            throws Exception {
        List<ClassInfo.Variable> table = frame.info.variables;
        // Lines executed in this frame since its last stop all carry frame.line (STEP_LINE stops on any change).
        ClassInfo.LineFacts last = frame.line == 0 ? ClassInfo.UNKNOWN_LINE : frame.info.line(frame.line);
        List<Integer> visibleNow = new ArrayList<>();
        List<LocalVariable> toRead = new ArrayList<>();
        for (int i = 0; i < table.size(); i++) {
            ClassInfo.Variable variable = table.get(i);
            boolean visible = variable.visibleAt(bci);
            if (visible) {
                visibleNow.add(i);
                if (!frame.visible[i] || last.storedSlots.get(variable.slot())) {
                    toRead.add(frame.variables.get(i));
                }
            }
        }
        visibleNow.sort((a, b) -> Integer.compare(table.get(a).slot(), table.get(b).slot()));
        if (!toRead.isEmpty()) {
            Map<LocalVariable, Value> read = top(thread, stack).getValues(toRead);
            localReads++;
            localSlotsRead += toRead.size();
            for (int i = 0; i < table.size(); i++) {
                LocalVariable variable = frame.variables.get(i);
                if (read.containsKey(variable)) {
                    frame.values[i] = read.get(variable);
                }
            }
        }
        for (int i = 0; i < table.size(); i++) {
            frame.visible[i] = false;
        }
        for (int index : visibleNow) {
            frame.visible[index] = true;
            names.add(table.get(index).name());
            values.add(encode(frame.values[index], 0));
        }
    }

    private void writeStep(int line, int method, int depth, List<String> names, List<String> values) {
        for (int d = previousDepth; d < depth; d++) {
            envs.add(new HashMap<>());
            orders.add(List.of());
        }
        while (envs.size() > depth) {
            envs.remove(envs.size() - 1);
            orders.remove(orders.size() - 1);
        }
        previousDepth = depth;
        Map<String, String> env = envs.get(depth - 1);
        boolean orderChanged = !names.equals(orders.get(depth - 1));
        if (orderChanged) {
            env.keySet().retainAll(names);
            orders.set(depth - 1, List.copyOf(names));
        }
        StringBuilder sets = new StringBuilder();
        for (int i = 0; i < names.size(); i++) {
            String name = names.get(i);
            String value = values.get(i);
            if (!value.equals(env.get(name))) {
                env.put(name, value);
                Json.string(sets.length() == 0 ? sets : sets.append(','), name).append(':').append(value);
            }
        }
        StringBuilder event = beginEvent().append('[').append(line).append(',').append(method).append(',').append(depth);
        String[] tail = {
            sets.length() == 0 ? "0" : "{" + sets + "}",
            orderChanged ? orderJson(names) : "0",
            heapDelta.isEmpty() ? "0" : heapJson(),
        };
        int last = tail.length - 1;
        while (last >= 0 && tail[last].equals("0")) {
            last--;
        }
        for (int i = 0; i <= last; i++) {
            event.append(',').append(tail[i]);
        }
        event.append(']');
        steps++;
    }

    private static String orderJson(List<String> names) {
        StringBuilder out = new StringBuilder("[");
        for (int i = 0; i < names.size(); i++) {
            Json.string(i == 0 ? out : out.append(','), names.get(i));
        }
        return out.append(']').toString();
    }

    private String heapJson() {
        StringBuilder out = new StringBuilder("{");
        for (Map.Entry<Long, String> entry : heapDelta.entrySet()) {
            if (out.length() > 1) {
                out.append(',');
            }
            out.append('"').append(entry.getKey()).append("\":").append(entry.getValue());
        }
        return out.append('}').toString();
    }

    /** Encodes one value; arrays (levels 0-1) and player objects (level 0) are expanded into the heap delta. */
    private String encode(Value value, int level) {
        if (value == null) {
            return "null";
        }
        if (value instanceof StringReference) {
            return Json.quote(((StringReference) value).value());
        }
        if (value instanceof PrimitiveValue) {
            return primitive((PrimitiveValue) value);
        }
        ObjectReference object = (ObjectReference) value;
        long id = object.uniqueID();
        ReferenceType type = object.referenceType();
        if (object instanceof ArrayReference && level <= 1) {
            expandArray((ArrayReference) object, id, type, level);
        } else if (level == 0 && isPlayer(type)) {
            expandObject(object, id, type);
        } else if (!heap.containsKey(id)) {
            heap.put(id, new Known());
            heapDelta.putIfAbsent(id, "{\"t\":" + Json.quote(type.name()) + "}");
        }
        return "{\"r\":" + id + "}";
    }

    private void expandArray(ArrayReference array, long id, ReferenceType type, int level) {
        Integer done = expandedAt.get(id);
        if (done != null && done <= level) {
            return;
        }
        expandedAt.put(id, level);
        Known known = heap.get(id);
        if (lazy && known != null && known.elementValues != null && known.version == heapVersion) {
            if (!known.leafElements) {
                for (Value element : known.elementValues) {
                    encode(element, level + 1);
                }
            }
            return;
        }
        int length = array.length();
        int shown = Math.min(length, MAX_ELEMENTS);
        List<Value> read = shown == 0 ? List.of() : array.getValues(0, shown);
        arrayReads++;
        String[] encoded = new String[shown];
        for (int i = 0; i < shown; i++) {
            encoded[i] = encode(read.get(i), level + 1);
        }
        boolean fresh = known == null || known.elements == null;
        known = known == null ? new Known() : known;
        known.elementValues = read;
        known.version = heapVersion;
        known.leafElements = isLeaf(((ArrayType) type).componentSignature());
        heap.put(id, known);
        if (fresh) {
            known.elements = encoded;
            heapDelta.put(id, "{\"t\":" + Json.quote(type.name()) + ",\"n\":" + length + ",\"e\":[" + String.join(",", encoded) + "]}");
            return;
        }
        StringBuilder changed = new StringBuilder();
        for (int i = 0; i < shown; i++) {
            if (!encoded[i].equals(known.elements[i])) {
                known.elements[i] = encoded[i];
                (changed.length() == 0 ? changed : changed.append(',')).append('"').append(i).append("\":").append(encoded[i]);
            }
        }
        if (changed.length() > 0) {
            heapDelta.put(id, "{\"e\":{" + changed + "}}");
        }
    }

    private static boolean isLeaf(String componentSignature) {
        return componentSignature.length() == 1 || componentSignature.equals("Ljava/lang/String;");
    }

    private void expandObject(ObjectReference object, long id, ReferenceType type) {
        if (expandedAt.containsKey(id)) {
            return;
        }
        expandedAt.put(id, 0);
        Known known = heap.get(id);
        List<Field> fields = instanceFieldsOf(type);
        if (lazy && known != null && known.fieldValues != null && known.version == heapVersion) {
            for (Field field : fields) {
                encode(known.fieldValues.get(field), 1);
            }
            return;
        }
        Map<Field, Value> read = fields.isEmpty() ? Map.of() : object.getValues(fields);
        objectReads++;
        Map<String, String> encoded = new LinkedHashMap<>();
        for (Field field : fields) {
            encoded.put(field.name(), encode(read.get(field), 1));
        }
        boolean fresh = known == null || known.fields == null;
        known = known == null ? new Known() : known;
        known.fieldValues = read;
        known.version = heapVersion;
        heap.put(id, known);
        if (fresh) {
            known.fields = encoded;
            heapDelta.put(id, "{\"t\":" + Json.quote(type.name()) + ",\"f\":" + fieldsJson(encoded) + "}");
            return;
        }
        Map<String, String> changed = new LinkedHashMap<>();
        for (Map.Entry<String, String> field : encoded.entrySet()) {
            if (!field.getValue().equals(known.fields.get(field.getKey()))) {
                changed.put(field.getKey(), field.getValue());
            }
        }
        known.fields = encoded;
        if (!changed.isEmpty()) {
            heapDelta.put(id, "{\"f\":" + fieldsJson(changed) + "}");
        }
    }

    private static String fieldsJson(Map<String, String> fields) {
        StringBuilder out = new StringBuilder("{");
        for (Map.Entry<String, String> field : fields.entrySet()) {
            Json.string(out.length() == 1 ? out : out.append(','), field.getKey()).append(':').append(field.getValue());
        }
        return out.append('}').toString();
    }

    private static String primitive(PrimitiveValue value) {
        if (value instanceof IntegerValue) {
            return Integer.toString(((IntegerValue) value).value());
        }
        if (value instanceof BooleanValue) {
            return ((BooleanValue) value).value() ? "true" : "false";
        }
        if (value instanceof CharValue) {
            return "{\"c\":" + Json.quote(String.valueOf(((CharValue) value).value())) + "}";
        }
        if (value instanceof LongValue) {
            return "{\"j\":\"" + ((LongValue) value).value() + "\"}";
        }
        if (value instanceof DoubleValue) {
            return "{\"d\":\"" + ((DoubleValue) value).value() + "\"}";
        }
        if (value instanceof FloatValue) {
            return "{\"f\":\"" + ((FloatValue) value).value() + "\"}";
        }
        if (value instanceof ShortValue) {
            return Short.toString(((ShortValue) value).value());
        }
        if (value instanceof ByteValue) {
            return Byte.toString(((ByteValue) value).value());
        }
        throw new IllegalArgumentException("unknown primitive " + value.type().name());
    }

    private boolean isPlayer(ReferenceType type) {
        return playerTypes.computeIfAbsent(type, t -> classInfos.containsKey(t.name()));
    }

    private ClassInfo.MethodInfo infoFor(Method method) {
        return methodInfos.computeIfAbsent(method, m -> {
            ClassInfo info = classInfos.get(m.declaringType().name());
            return info == null ? null : info.method(m.name(), m.signature());
        });
    }

    /** JDI's variables for the method, index-aligned with the class file's table; null if they do not line up. */
    private List<LocalVariable> variablesFor(Method method, ClassInfo.MethodInfo info) {
        return jdiVariables.computeIfAbsent(method, m -> {
            try {
                List<LocalVariable> variables = m.variables();
                if (variables.size() != info.variables.size()) {
                    return null;
                }
                for (int i = 0; i < variables.size(); i++) {
                    ClassInfo.Variable expected = info.variables.get(i);
                    if (!variables.get(i).name().equals(expected.name()) || !variables.get(i).signature().equals(expected.descriptor())) {
                        return null;
                    }
                }
                return variables;
            } catch (AbsentInformationException e) {
                return null;
            }
        });
    }

    private List<Field> instanceFieldsOf(ReferenceType type) {
        return instanceFields.computeIfAbsent(type, t -> {
            List<ReferenceType> chain = new ArrayList<>();
            for (ReferenceType at = t; at != null && isPlayer(at); at = at instanceof ClassType ? ((ClassType) at).superclass() : null) {
                chain.add(0, at);
            }
            List<Field> fields = new ArrayList<>();
            for (ReferenceType at : chain) {
                for (Field field : at.fields()) {
                    if (!field.isStatic() && !field.isSynthetic()) {
                        fields.add(field);
                    }
                }
            }
            return List.copyOf(fields);
        });
    }

    private Statics staticsOf(ReferenceType type) {
        return statics.computeIfAbsent(type, t -> {
            List<Field> fields = new ArrayList<>();
            if (isPlayer(t)) {
                for (Field field : t.fields()) {
                    if (field.isStatic() && !field.isSynthetic()) {
                        fields.add(field);
                    }
                }
            }
            return new Statics(List.copyOf(fields));
        });
    }

    private int methodId(Method method) {
        Integer id = methodIds.get(method);
        if (id != null) {
            return id;
        }
        id = methodIds.size();
        methodIds.put(method, id);
        String file;
        try {
            file = method.location().sourceName();
        } catch (AbsentInformationException e) {
            file = "";
        }
        if (methodTable.length() > 0) {
            methodTable.append(',');
        }
        methodTable.append("{\"c\":");
        Json.string(methodTable, method.declaringType().name()).append(",\"n\":");
        Json.string(methodTable, method.name()).append(",\"f\":");
        Json.string(methodTable, file).append('}');
        return id;
    }

    private StringBuilder beginEvent() {
        if (eventCount++ > 0) {
            events.append(',');
        }
        return events;
    }

    String toJson(String mainClass, String endJson) {
        flushOutput();
        StringBuilder out = new StringBuilder(events.length() + methodTable.length() + 256);
        out.append("{\"v\":1,\"main\":");
        Json.string(out, mainClass).append(",\"methods\":[").append(methodTable).append("],\"events\":[").append(events)
                .append("],\"end\":").append(endJson).append('}');
        return out.toString();
    }
}
