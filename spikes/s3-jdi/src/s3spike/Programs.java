package s3spike;

/**
 * The step-count workload: nested loops over two arrays with six locals in scope (args, values,
 * totals, sum, r, c), sized so that a line-step trace has exactly the requested number of stops.
 *
 * <p>Stops per run (derived from javac's line table, asserted by the recorder): lines 3-5 (3), the
 * outer for header's init (1), per row: the inner header's init (1), 3 per column (lines 8, 9 and the
 * inner update), line 11 (1) and the outer update (1); then the tail loop's init (1), 2 per tail
 * iteration, the optional pad line (0 or 1), the println (1) and main's closing brace (1).
 * So steps = 7 + rows * 3 * (COLUMNS + 1) + 2 * tail + pad.
 */
final class Programs {
    static final int COLUMNS = 50;
    static final int FIXED_STOPS = 7;
    static final int STOPS_PER_ROW = 3 * (COLUMNS + 1);

    private Programs() {
    }

    static String workload(int steps) {
        int rows = (steps - FIXED_STOPS) / STOPS_PER_ROW;
        if (rows < 1) {
            throw new IllegalArgumentException("workload needs at least " + (FIXED_STOPS + STOPS_PER_ROW) + " steps");
        }
        int rest = steps - FIXED_STOPS - rows * STOPS_PER_ROW;
        int tail = rest / 2;
        boolean pad = rest % 2 == 1;
        StringBuilder source = new StringBuilder();
        source.append("public class Workload {\n");
        source.append("    public static void main(String[] args) {\n");
        source.append("        int[] values = new int[").append(COLUMNS).append("];\n");
        source.append("        int[] totals = new int[").append(rows).append("];\n");
        source.append("        int sum = 0;\n");
        source.append("        for (int r = 0; r < ").append(rows).append("; r++) {\n");
        source.append("            for (int c = 0; c < ").append(COLUMNS).append("; c++) {\n");
        source.append("                values[c] = values[c] + r;\n");
        source.append("                sum = sum + values[c];\n");
        source.append("            }\n");
        source.append("            totals[r] = sum;\n");
        source.append("        }\n");
        source.append("        for (int k = 0; k < ").append(tail).append("; k++) {\n");
        source.append("            sum = sum - k;\n");
        source.append("        }\n");
        if (pad) {
            source.append("        sum = sum + 1;\n");
        }
        source.append("        System.out.println(sum);\n");
        source.append("    }\n");
        source.append("}\n");
        return source.toString();
    }
}
