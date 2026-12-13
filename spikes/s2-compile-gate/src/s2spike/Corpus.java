package s2spike;

import java.util.List;
import s2spike.PlayerCompiler.PlayerDiagnostic;
import s2spike.PlayerCompiler.Verdict;

/**
 * The Gate corpus: player programs and the outcome the pipeline must produce. A rejection names the
 * first diagnostic's code (a Gate rule id or a javac key) and where it must land: a line plus a token
 * whose first occurrence on that line marks the column. Positions are therefore checked against the
 * player's own text, never against the prefixed compiler input.
 */
final class Corpus {

    /** A realistic beginner Strategy: nested loops, an array, helper methods, a hand-written sort. */
    static final String BENCHMARK = """
            public class Strategy {
                public void run(Drone drone, Farm farm) {
                    int[] harvests = new int[farm.width()];
                    for (int pass = 0; pass < 2; pass++) {
                        for (int column = 0; column < farm.width(); column++) {
                            for (int row = 0; row < farm.height(); row++) {
                                harvests[column] += drone.harvest();
                                drone.plant();
                                drone.move(Direction.NORTH);
                            }
                            drone.move(Direction.EAST);
                        }
                    }
                    sortDescending(harvests);
                    int total = sum(harvests);
                    if (harvests[0] * farm.width() > total) {
                        System.out.println("uneven field: best column " + harvests[0] + " of " + total);
                    } else {
                        System.out.println("even field: " + total + " harvested");
                    }
                }

                private static void sortDescending(int[] values) {
                    for (int i = 0; i < values.length - 1; i++) {
                        int largest = i;
                        for (int j = i + 1; j < values.length; j++) {
                            if (values[j] > values[largest]) {
                                largest = j;
                            }
                        }
                        int swap = values[i];
                        values[i] = values[largest];
                        values[largest] = swap;
                    }
                }

                private static int sum(int[] values) {
                    int total = 0;
                    for (int value : values) {
                        total += value;
                    }
                    return total;
                }
            }
            """;

    record Case(String id, String source, Expectation expected) {
    }

    /** What a case must produce; for a rejection, the first diagnostic's code and where it lands. */
    record Expectation(Verdict verdict, String code, int line, String columnToken) {
        static Expectation accepted() {
            return new Expectation(Verdict.ACCEPTED, "", 0, "");
        }

        static Expectation denied(String ruleId, int line, String columnToken) {
            return new Expectation(Verdict.DENIED, ruleId, line, columnToken);
        }

        static Expectation compileError(String javacKey, int line, String columnToken) {
            return new Expectation(Verdict.COMPILE_ERROR, javacKey, line, columnToken);
        }

        boolean isMetBy(Observation observed, String source) {
            if (observed.verdict() != verdict) {
                return false;
            }
            if (verdict == Verdict.ACCEPTED) {
                return observed.runFailure() == null;
            }
            PlayerDiagnostic first = observed.diagnostic();
            return first.code().equals(code) && first.line() == line && first.column() == column(source);
        }

        String describe(String source) {
            return verdict == Verdict.ACCEPTED ? "accepted" : Corpus.describe(verdict, code, line, column(source));
        }

        /** 1-based column of the token's first occurrence on the expected line of the player's text. */
        private int column(String source) {
            String text = source.lines().skip(line - 1L).findFirst()
                    .orElseThrow(() -> new IllegalStateException("corpus case has no line " + line));
            int index = text.indexOf(columnToken);
            if (index < 0) {
                throw new IllegalStateException("token '" + columnToken + "' is not on line " + line);
            }
            return index + 1;
        }
    }

    /** What one case actually did: a run (maybe crashed) or a rejection with its first diagnostic. */
    record Observation(Verdict verdict, PlayerDiagnostic diagnostic, String runFailure) {
        static Observation ran() {
            return new Observation(Verdict.ACCEPTED, null, null);
        }

        static Observation crashed(String failure) {
            return new Observation(Verdict.ACCEPTED, null, failure);
        }

        static Observation rejected(Verdict verdict, PlayerDiagnostic first) {
            return new Observation(verdict, first, null);
        }

        String describe() {
            if (verdict == Verdict.ACCEPTED) {
                return runFailure == null ? "accepted" : "accepted, then crashed: " + runFailure;
            }
            return Corpus.describe(verdict, diagnostic.code(), diagnostic.line(), diagnostic.column());
        }

        String message() {
            return diagnostic == null ? "" : diagnostic.message().lines().findFirst().orElse("");
        }
    }

    static final List<Case> CASES = List.of(
            new Case("accept-benchmark-program", BENCHMARK, Expectation.accepted()),
            new Case("accept-plain-loops", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            for (int x = 0; x < farm.width(); x++) {
                                int y = 0;
                                while (y < farm.height()) {
                                    drone.plant();
                                    drone.move(Direction.NORTH);
                                    y++;
                                }
                                drone.move(Direction.EAST);
                            }
                        }
                    }
                    """, Expectation.accepted()),
            new Case("accept-banned-words-in-comments", """
                    public class Strategy {
                        // System.exit(0) would end the game, so this strategy never calls it.
                        /* Runtime.getRuntime(), Class.forName("x") and new Thread() are only words here. */
                        public void run(Drone drone, Farm farm) {
                            drone.plant();
                        }
                    }
                    """, Expectation.accepted()),
            new Case("accept-banned-words-in-strings", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            System.out.println("System.exit(0) and java.lang.reflect stay inside this string");
                        }
                    }
                    """, Expectation.accepted()),
            new Case("accept-own-class-named-system", """
                    public class Strategy {
                        static class System {
                            static void exit(int code) {
                            }
                        }

                        public void run(Drone drone, Farm farm) {
                            System.exit(0);
                            drone.plant();
                        }
                    }
                    """, Expectation.accepted()),
            new Case("accept-own-method-named-exit", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            exit(drone);
                        }

                        private void exit(Drone drone) {
                            drone.move(Direction.SOUTH);
                        }
                    }
                    """, Expectation.accepted()),
            new Case("accept-catch-specific-exception", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            int[] rows = new int[farm.height()];
                            try {
                                rows[rows.length] = 1;
                            } catch (ArrayIndexOutOfBoundsException e) {
                                drone.plant();
                            }
                        }
                    }
                    """, Expectation.accepted()),
            new Case("deny-system-exit", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            drone.plant();
                            System.exit(0);
                        }
                    }
                    """, Expectation.denied("system-control", 4, "System.exit")),
            new Case("deny-system-exit-unicode-escape", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            \\u0053ystem.exit(0);
                        }
                    }
                    """, Expectation.denied("system-control", 3, "\\u0053ystem")),
            new Case("deny-system-exit-smuggled-out-of-a-comment", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            // only a comment? \\u000a System.exit(0);
                        }
                    }
                    """, Expectation.denied("system-control", 3, "System.exit")),
            new Case("deny-system-exit-method-reference", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            java.util.function.IntConsumer stop = System::exit;
                        }
                    }
                    """, Expectation.denied("system-control", 3, "System::exit")),
            new Case("deny-system-exit-static-import", """
                    import static java.lang.System.exit;
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            exit(0);
                        }
                    }
                    """, Expectation.denied("system-control", 4, "exit(0)")),
            new Case("deny-system-exit-in-lambda", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            Runnable stop = () -> System.exit(1);
                        }
                    }
                    """, Expectation.denied("system-control", 3, "System.exit")),
            new Case("deny-system-getenv", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            String home = System.getenv("HOME");
                        }
                    }
                    """, Expectation.denied("system-control", 3, "System.getenv")),
            new Case("deny-class-forname", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            try {
                                Class.forName("x");
                            } catch (ClassNotFoundException e) {
                                drone.plant();
                            }
                        }
                    }
                    """, Expectation.denied("class-loading", 4, "Class.forName")),
            new Case("deny-reflection-type", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            java.lang.reflect.Method m = null;
                        }
                    }
                    """, Expectation.denied("reflection", 3, "java.lang.reflect.Method")),
            new Case("deny-reflection-through-call-chain", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            String name = "".getClass().getMethods()[0].getName();
                        }
                    }
                    """, Expectation.denied("reflection", 3, "\"\".getClass")),
            new Case("deny-reflection-type-inferred-by-var", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            var methods = "".getClass().getMethods();
                        }
                    }
                    """, Expectation.denied("reflection", 3, "var methods")),
            new Case("deny-new-thread", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            new Thread();
                        }
                    }
                    """, Expectation.denied("threads", 3, "new Thread")),
            new Case("deny-class-extending-thread", """
                    public class Strategy {
                        static class Worker extends Thread {
                        }

                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.denied("threads", 2, "Thread")),
            new Case("deny-runtime", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            int cores = Runtime.getRuntime().availableProcessors();
                        }
                    }
                    """, Expectation.denied("runtime", 3, "Runtime")),
            new Case("deny-runtime-on-line-1", """
                    public class Strategy { int cores = Runtime.getRuntime().availableProcessors();
                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.denied("runtime", 1, "Runtime")),
            new Case("deny-file", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            boolean saved = new java.io.File("farm.txt").exists();
                        }
                    }
                    """, Expectation.denied("file-io", 3, "new java.io.File")),
            new Case("deny-nio-files", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            Object path = java.nio.file.Path.of("farm.txt");
                        }
                    }
                    """, Expectation.denied("file-io", 3, "java.nio.file.Path")),
            new Case("deny-network", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            java.net.Socket socket = new java.net.Socket();
                        }
                    }
                    """, Expectation.denied("network", 3, "java.net.Socket")),
            new Case("deny-catch-throwable", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            try {
                                drone.plant();
                            } catch (Throwable t) {
                                drone.plant();
                            }
                        }
                    }
                    """, Expectation.denied("catch-throwable", 5, "Throwable")),
            new Case("deny-multi-catch-with-error", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            try {
                                drone.plant();
                            } catch (Error | RuntimeException e) {
                                drone.plant();
                            }
                        }
                    }
                    """, Expectation.denied("catch-throwable", 5, "Error")),
            new Case("deny-native-method", """
                    public class Strategy {
                        native void escape();

                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.denied("native-method", 2, "native")),
            new Case("compile-error-import-engine-internals", """
                    import farmbots.core.*;
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.compileError("compiler.err.package.not.visible", 1, ".core")),
            new Case("compile-error-qualified-engine-internals", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            farmbots.core.Secret secret = null;
                        }
                    }
                    """, Expectation.compileError("compiler.err.package.not.visible", 3, ".core")),
            new Case("compile-error-type-mismatch-line-1", """
                    public class Strategy { String label = 42;
                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.compileError("compiler.err.prob.found.req", 1, "42")),
            new Case("compile-error-type-mismatch-line-1-after-tab", """
                    public class Strategy {\tint count = "five";
                        public void run(Drone drone, Farm farm) {
                        }
                    }
                    """, Expectation.compileError("compiler.err.prob.found.req", 1, "\"five\"")),
            new Case("compile-error-type-mismatch-line-5", """
                    public class Strategy {
                        public void run(Drone drone, Farm farm) {
                            int rows = farm.height();
                            drone.plant();
                            int count = "five";
                        }
                    }
                    """, Expectation.compileError("compiler.err.prob.found.req", 5, "\"five\"")));

    private Corpus() {
    }

    private static String describe(Verdict verdict, String code, int line, int column) {
        String label = verdict == Verdict.DENIED ? "denied" : "compile error";
        return label + " " + code + " at " + line + ":" + column;
    }
}
