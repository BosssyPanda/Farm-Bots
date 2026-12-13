package farmbots.harness;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;
import javax.lang.model.SourceVersion;

/**
 * What the harness calls for one case (M1 step 4): Strategy.run(Drone, Farm), or a Strategy method that a
 * HARNESS requiresMethod rule declares, with typed arguments. An argument is one of the case's API objects
 * (its plot's shelf or ledger, the farm, the drone) or a value the engine copies in: an int, long, boolean,
 * double, String, int[], String[] or int[][] (the last two since M1 step 5a). The called method may change
 * an array argument; checks read it back with CaseState.argumentIntArray and its kin. Immutable.
 */
public final class Call {
    /** An argument's kind, and the parameter type it fills (as a requiresMethod rule names it). */
    public enum Kind {
        SHELF("Shelf"),
        LEDGER("Ledger"),
        FARM("Farm"),
        DRONE("Drone"),
        INT("int"),
        LONG("long"),
        BOOLEAN("boolean"),
        DOUBLE("double"),
        STRING("String"),
        INT_ARRAY("int[]"),
        STRING_ARRAY("String[]"),
        INT_GRID("int[][]");

        private final String type;

        Kind(String type) {
            this.type = type;
        }

        /** The parameter type, as a requiresMethod rule names it: "Ledger", "int[]". */
        public String type() {
            return type;
        }
    }

    /** One argument. The value accessors throw IllegalStateException for another kind. */
    public static final class Arg {
        private final Kind kind;
        private final long whole;
        private final double real;
        private final String text;
        private final int[] array;
        private final String[] texts;
        private final int[][] rows;

        private Arg(Kind kind, long whole, double real, String text, int[] array) {
            this(kind, whole, real, text, array, null, null);
        }

        private Arg(Kind kind, long whole, double real, String text, int[] array, String[] texts, int[][] rows) {
            this.kind = kind;
            this.whole = whole;
            this.real = real;
            this.text = text;
            this.array = array;
            this.texts = texts;
            this.rows = rows;
        }

        public Kind kind() {
            return kind;
        }

        public String type() {
            return kind.type();
        }

        public int intValue() {
            expect(Kind.INT);
            return (int) whole;
        }

        public long longValue() {
            expect(Kind.LONG);
            return whole;
        }

        public boolean booleanValue() {
            expect(Kind.BOOLEAN);
            return whole != 0;
        }

        public double doubleValue() {
            expect(Kind.DOUBLE);
            return real;
        }

        public String stringValue() {
            expect(Kind.STRING);
            return text;
        }

        /** A copy of an int[] argument. */
        public int[] intArray() {
            expect(Kind.INT_ARRAY);
            return array.clone();
        }

        /** A copy of a String[] argument. */
        public String[] stringArray() {
            expect(Kind.STRING_ARRAY);
            return texts.clone();
        }

        /** A copy of an int[][] argument, row by row. */
        public int[][] intGrid() {
            expect(Kind.INT_GRID);
            return Values.copy(rows);
        }

        private void expect(Kind wanted) {
            if (kind != wanted) {
                throw new IllegalStateException("this argument is a " + kind.type() + ", not a " + wanted.type());
            }
        }
    }

    private static final String RUN = "run";
    private static final List<String> RUN_PARAMS = List.of("Drone", "Farm");

    private final String name;
    private final List<Arg> args;

    private Call(String name, List<Arg> args) {
        this.name = name;
        this.args = args;
    }

    /** Strategy.run(drone, farm), on a new Strategy. */
    public static Call run() {
        return new Call(RUN, List.of());
    }

    /** Strategy's method name(args...); a HARNESS requiresMethod rule must declare it. Use run() for run. */
    public static Call method(String name, Arg... args) {
        Objects.requireNonNull(name, "name");
        if (!SourceVersion.isIdentifier(name) || SourceVersion.isKeyword(name)) {
            throw new IllegalArgumentException("not a method name: " + name);
        }
        if (name.equals(RUN)) {
            throw new IllegalArgumentException("Strategy.run is Call.run()");
        }
        List<Arg> list = new ArrayList<>();
        for (Arg arg : args) {
            list.add(Objects.requireNonNull(arg, "arg"));
        }
        return new Call(name, List.copyOf(list));
    }

    /** The case plot's shelf (the object farm.shelf() returns). */
    public static Arg shelf() {
        return new Arg(Kind.SHELF, 0, 0, null, null);
    }

    /** The case plot's ledger (the object farm.ledger() returns). */
    public static Arg ledger() {
        return new Arg(Kind.LEDGER, 0, 0, null, null);
    }

    /** The case's farm. */
    public static Arg farm() {
        return new Arg(Kind.FARM, 0, 0, null, null);
    }

    /** The case's drone. */
    public static Arg drone() {
        return new Arg(Kind.DRONE, 0, 0, null, null);
    }

    public static Arg of(int value) {
        return new Arg(Kind.INT, value, 0, null, null);
    }

    public static Arg of(long value) {
        return new Arg(Kind.LONG, value, 0, null, null);
    }

    public static Arg of(boolean value) {
        return new Arg(Kind.BOOLEAN, value ? 1 : 0, 0, null, null);
    }

    public static Arg of(double value) {
        return new Arg(Kind.DOUBLE, 0, value, null, null);
    }

    public static Arg of(String value) {
        return new Arg(Kind.STRING, 0, 0, Objects.requireNonNull(value, "value"), null);
    }

    /** An int[] argument, copied in: later changes to the caller's array change nothing here. */
    public static Arg of(int[] value) {
        return new Arg(Kind.INT_ARRAY, 0, 0, null, Arrays.copyOf(Objects.requireNonNull(value, "value"), value.length));
    }

    /** A String[] argument, copied in; no element may be null. */
    public static Arg of(String[] value) {
        Objects.requireNonNull(value, "value");
        for (String element : value) {
            Objects.requireNonNull(element, "a String[] argument's element");
        }
        return new Arg(Kind.STRING_ARRAY, 0, 0, null, null, value.clone(), null);
    }

    /** An int[][] argument, copied in row by row; no row may be null (rows may differ in length). */
    public static Arg of(int[][] value) {
        Objects.requireNonNull(value, "value");
        for (int[] row : value) {
            Objects.requireNonNull(row, "an int[][] argument's row");
        }
        return new Arg(Kind.INT_GRID, 0, 0, null, null, null, Values.copy(value));
    }

    public boolean isRun() {
        return args.isEmpty() && name.equals(RUN);
    }

    /** The method's name ("run" for Strategy.run). */
    public String name() {
        return name;
    }

    public List<Arg> args() {
        return args;
    }

    /** The parameter types the call fills, as a requiresMethod rule names them: Strategy.run's are Drone and Farm. */
    public List<String> paramTypes() {
        if (isRun()) {
            return RUN_PARAMS;
        }
        List<String> types = new ArrayList<>();
        for (Arg arg : args) {
            types.add(arg.type());
        }
        return List.copyOf(types);
    }

    /** find(Ledger, int): the call's signature, for messages. */
    String signature() {
        return name + "(" + String.join(", ", paramTypes()) + ")";
    }
}
