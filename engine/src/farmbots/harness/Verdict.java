package farmbots.harness;

import farmbots.core.JsonOut;
import java.util.List;
import java.util.Objects;

/**
 * The hidden harness's answer (AGENTS.md §5.5 verdict; M1 step 4): passed when every check passed;
 * per check its id, whether it passed and, if not, the message about the first case it failed (rule R5:
 * the category and one counterexample); the run's seed; the hash of the graded code; the operations
 * every case counted; and how many hidden cases passed every check, out of the objective's case count
 * (the Results screen's "hidden tests x/y", M1 step 5a). Its JSON bytes are deterministic: fixed key
 * order, checks in declaration order, values the engine formatted itself, no timestamps (timing lives in
 * the envelope's meta).
 */
public record Verdict(boolean passed, List<CheckVerdict> checks, long seed, String codeHash, Ops ops, Cases cases) {
    /** One check: passed, or the message of its first failing case. */
    public record CheckVerdict(String id, boolean passed, String message) {
        public CheckVerdict {
            Objects.requireNonNull(id, "id");
            if (passed != (message == null)) {
                throw new IllegalArgumentException("a passed check has no message and a failed one has one");
            }
        }
    }

    /** Shelf compares and swaps and ledger probes, summed over the cases that ran. */
    public record Ops(long compares, long swaps, long probes) {
    }

    /**
     * The hidden cases that passed every check (a case that failed to complete, was cut off by the run's
     * time limit or never ran did not pass), out of total, the objective's case count.
     */
    public record Cases(int passed, int total) {
        public Cases {
            if (total < 1 || passed < 0 || passed > total) {
                throw new IllegalArgumentException("cases passed must run from 0 to a positive total, got " + passed + " of " + total);
            }
        }
    }

    public Verdict {
        checks = List.copyOf(checks);
        Objects.requireNonNull(codeHash, "codeHash");
        Objects.requireNonNull(ops, "ops");
        Objects.requireNonNull(cases, "cases");
        boolean all = !checks.isEmpty();
        for (CheckVerdict check : checks) {
            all &= check.passed();
        }
        if (passed != all) {
            throw new IllegalArgumentException("a verdict passes exactly when every check passed");
        }
        if (passed != (cases.passed() == cases.total())) {
            throw new IllegalArgumentException("a verdict passes exactly when every case passed, not " + cases.passed() + " of " + cases.total());
        }
    }

    /** A verdict that passed exactly when every check did. */
    static Verdict of(List<CheckVerdict> checks, long seed, String codeHash, Ops ops, Cases cases) {
        boolean all = !checks.isEmpty();
        for (CheckVerdict check : checks) {
            all &= check.passed();
        }
        return new Verdict(all, checks, seed, codeHash, ops, cases);
    }

    /**
     * {"passed","checks":[{"id","passed","message"}],"seed","codeHash","ops":{"compares","swaps","probes"},
     * "cases":{"passed","total"}}.
     */
    public String toJson() {
        StringBuilder out = new StringBuilder(256);
        out.append("{\"passed\":").append(passed).append(",\"checks\":[");
        for (int i = 0; i < checks.size(); i++) {
            CheckVerdict check = checks.get(i);
            out.append(i == 0 ? "{\"id\":" : ",{\"id\":");
            JsonOut.string(out, check.id()).append(",\"passed\":").append(check.passed()).append(",\"message\":");
            JsonOut.string(out, check.message()).append('}');
        }
        out.append("],\"seed\":").append(seed).append(",\"codeHash\":");
        JsonOut.string(out, codeHash).append(",\"ops\":{\"compares\":").append(ops.compares()).append(",\"swaps\":").append(ops.swaps())
                .append(",\"probes\":").append(ops.probes()).append("},\"cases\":{\"passed\":").append(cases.passed()).append(",\"total\":")
                .append(cases.total()).append("}}");
        return out.toString();
    }
}
