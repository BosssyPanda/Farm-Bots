package farmbots.test;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.Values;
import farmbots.verify.StructureRules;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The two-objective fixture for the harness tests (M1 step 4; real objectives arrive in step 5):
 * fixture-shelf-sort (Strategy.run sorts the farm's shelf; checks the order and the swap count) and
 * fixture-ledger-search (the harness calls int find(Ledger, int); checks the answer and the probe count).
 */
final class FixtureSpecs {
    static final String SHELF_SORT_ID = "fixture-shelf-sort";
    static final String LEDGER_SEARCH_ID = "fixture-ledger-search";

    /** Bubble sort: n - 1 passes of adjacent compares, swapping out-of-order pairs. */
    static final String SORT_REFERENCE = "Shelf shelf = farm.shelf();\nint n = shelf.size();\nfor (int i = 0; i < n - 1; i++) {\n"
            + "    for (int j = 0; j < n - 1 - i; j++) {\n        if (shelf.compare(j, j + 1) > 0) {\n            shelf.swap(j, j + 1);\n"
            + "        }\n    }\n}\n";
    /** The starter: does nothing (R1: it must fail). */
    static final String SORT_STARTER = "// Sort the shelf.\n";

    /** Binary search: at most ceil(log2(n + 1)) probes. */
    static final String SEARCH_REFERENCE = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n        int lo = 0;\n"
            + "        int hi = ledger.size() - 1;\n        while (lo <= hi) {\n            int mid = (lo + hi) / 2;\n"
            + "            int value = ledger.probe(mid);\n            if (value == target) {\n                return mid;\n            }\n"
            + "            if (value < target) {\n                lo = mid + 1;\n            } else {\n                hi = mid - 1;\n            }\n"
            + "        }\n        return -1;\n    }\n}\n";
    /** A linear search: right answers, too many probes. */
    static final String SEARCH_LINEAR = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n"
            + "        for (int i = 0; i < ledger.size(); i++) {\n            if (ledger.probe(i) == target) {\n                return i;\n"
            + "            }\n        }\n        return -1;\n    }\n}\n";

    private FixtureSpecs() {
    }

    static Map<String, ObjectiveSpec> registry() {
        return Map.of(SHELF_SORT_ID, new ShelfSort(), LEDGER_SEARCH_ID, new LedgerSearch());
    }

    /** Strategy.run must sort the farm's shelf with compares and swaps. */
    static final class ShelfSort implements ObjectiveSpec {
        @Override
        public String id() {
            return SHELF_SORT_ID;
        }

        @Override
        public int caseCount() {
            return 20;
        }

        /** Cases 0 and 1 are the empty and the one-item shelf; then 2 to 8 items from -50 to 99. */
        @Override
        public Case makeCase(CaseRng rng, int index) {
            int size = index < 2 ? index : rng.nextInt(2, 9);
            int[] items = new int[size];
            for (int i = 0; i < size; i++) {
                items[i] = rng.nextInt(-50, 100);
            }
            return new Case("the shelf " + Values.list(items), Plot.of(4, 2).withShelf(items), Call.run());
        }

        @Override
        public List<Check> checks() {
            return List.of(new Check("sorted", "Not sorted", FixtureSpecs::sorted), new Check("swap-budget", "Too many swaps", FixtureSpecs::swapBudget));
        }

        @Override
        public List<StructureRules.Rule> structureRules() {
            return List.of(StructureRules.requiresNestedLoop());
        }

        @Override
        public Set<String> featuresUnlocked() {
            return Set.of();
        }
    }

    static void sorted(CaseState state, CheckResult result) {
        int[] items = state.shelf();
        for (int i = 1; i < items.length; i++) {
            if (items[i - 1] > items[i]) {
                result.fail("the shelf ended as " + Values.list(items));
                return;
            }
        }
        result.pass();
    }

    static void swapBudget(CaseState state, CheckResult result) {
        int size = state.plot().shelf().length;
        int allowed = size * (size - 1) / 2;
        if (state.swaps() > allowed) {
            result.fail("your code made " + state.swaps() + " swaps; at most " + allowed + " are needed");
            return;
        }
        result.pass();
    }

    /** The harness calls int find(Ledger ledger, int target); the answer must be right within ceil(log2(n + 1)) probes. */
    static final class LedgerSearch implements ObjectiveSpec {
        @Override
        public String id() {
            return LEDGER_SEARCH_ID;
        }

        @Override
        public int caseCount() {
            return 24;
        }

        /** 1 to 30 increasing entries; even cases look for an entry, odd cases for a value just past the last one. */
        @Override
        public Case makeCase(CaseRng rng, int index) {
            int size = 1 + rng.nextInt(30);
            int[] entries = new int[size];
            int value = rng.nextInt(-20, 20);
            for (int i = 0; i < size; i++) {
                entries[i] = value;
                value += 1 + rng.nextInt(5);
            }
            int target = index % 2 == 0 ? entries[rng.nextInt(size)] : entries[size - 1] + 1 + rng.nextInt(3);
            return new Case("the ledger " + Values.list(entries) + " and target " + target, Plot.of(4, 2).withLedger(entries),
                    Call.method("find", Call.ledger(), Call.of(target)));
        }

        @Override
        public List<Check> checks() {
            return List.of(new Check("finds-target", "Wrong result", FixtureSpecs::findsTarget),
                    new Check("probe-budget", "Too many probes", FixtureSpecs::probeBudget));
        }

        @Override
        public List<StructureRules.Rule> structureRules() {
            return List.of(StructureRules.requiresMethod("find", List.of("Ledger", "int"), "int", StructureRules.Caller.HARNESS));
        }

        @Override
        public Set<String> featuresUnlocked() {
            return Set.of();
        }
    }

    static void findsTarget(CaseState state, CheckResult result) {
        int target = state.call().args().get(1).intValue();
        int[] entries = state.ledger();
        int expected = -1;
        for (int i = 0; i < entries.length; i++) {
            if (entries[i] == target) {
                expected = i;
            }
        }
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected);
            return;
        }
        result.pass();
    }

    static void probeBudget(CaseState state, CheckResult result) {
        int size = state.ledger().length;
        int allowed = 32 - Integer.numberOfLeadingZeros(size);
        if (state.probes() > allowed) {
            result.fail("your method probed " + state.probes() + " entries; at most " + allowed + " are needed");
            return;
        }
        result.pass();
    }
}
