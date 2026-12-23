package farmbots.test;

import farmbots.cli.MiniJson;
import farmbots.content.Content;
import farmbots.content.ContentIndex;
import farmbots.content.StepIndex;
import farmbots.harness.Harness;
import farmbots.step.Splice;
import farmbots.step.StepDef;
import farmbots.step.StepSpec;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.Repairer;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The autocorrect test sets, run inside one JVM (not part of AllTests):
 * {@code TypoSet <cases.json> typo|wrong <part> <parts> <per>}. cases.json comes from scripts/autocorrect/typo-cases.mjs.
 * typo: makes typical typos (a letter dropped, doubled, swapped, a neighbour key, wrong capitals, a missing ; or ) or ())
 * in the lines the player types of each model answer, and counts how they come out: repaired to exactly the model text,
 * repaired to something else (listed), asked, left alone (with today's reason), or still compiling as typed.
 * wrong: the same for every wrong program (given code, wrong Tweak tokens, challenge starters and fakes): a repair must
 * give the wrong program back, never anything else.
 */
public final class TypoSet {
    private static final String KEYS = "qwertyuiop asdfghjkl zxcvbnm";
    private static final PlayerCompiler COMPILER = new PlayerCompiler();

    private record Prog(String id, String kind, Wrapper wrapper, List<SourceFile> model, List<String[]> wrongLabels, List<List<SourceFile>> wrongs) {
    }

    private record Setup(Gate gate, Map<String, String> given, Predicate<List<SourceFile>> allowed, Set<String> avoid) {
    }

    public static void main(String[] args) throws Exception {
        Object parsed = MiniJson.parse(Files.readString(Path.of(args[0])));
        boolean wrong = args[1].equals("wrong");
        int part = Integer.parseInt(args[2]);
        int parts = Integer.parseInt(args[3]);
        int per = Integer.parseInt(args[4]);
        List<Prog> progs = new ArrayList<>();
        for (Object o : (List<?>) parsed) {
            Map<?, ?> m = (Map<?, ?>) o;
            List<SourceFile> model = files(m.get("model"));
            List<String[]> labels = new ArrayList<>();
            List<List<SourceFile>> wrongs = new ArrayList<>();
            for (Object w : (List<?>) m.get("wrongs")) {
                labels.add(new String[] {(String) ((Map<?, ?>) w).get("label")});
                wrongs.add(files(((Map<?, ?>) w).get("files")));
            }
            progs.add(new Prog((String) m.get("id"), (String) m.get("kind"), Wrapper.fromWire((String) m.get("wrapper")).orElseThrow(), model, labels, wrongs));
        }
        Map<String, Integer> counts = new HashMap<>();
        List<String> listed = new ArrayList<>();
        long start = System.nanoTime();
        long repairNanos = 0;
        int repairRuns = 0;
        for (int i = part; i < progs.size(); i += parts) {
            Prog prog = progs.get(i);
            Setup setup = setup(prog);
            if (!wrong) {
                for (List<SourceFile> mutant : mutants(prog.id, prog.model, setup.given, per)) {
                    long t = System.nanoTime();
                    classify("typo " + prog.id, prog.model, mutant, prog, setup, counts, listed);
                    repairNanos += System.nanoTime() - t;
                    repairRuns++;
                }
            } else {
                // a Tweak has hundreds of wrong tokens: every one is run once as typed; typos only on a sample of the wrong programs
                for (int w = 0; w < prog.wrongs.size(); w++) {
                    List<SourceFile> base = prog.wrongs.get(w);
                    String label = prog.id + " " + prog.wrongLabels.get(w)[0];
                    classify("wrong-plain " + label, base, base, prog, setup, counts, listed);
                    if (w % Math.max(1, prog.wrongs.size() / 6) == 0) {
                        for (List<SourceFile> mutant : mutants(label, base, setup.given, Math.max(1, per / 2))) {
                            classify("wrong-typo " + label, base, mutant, prog, setup, counts, listed);
                        }
                    }
                }
            }
        }
        for (String line : listed) {
            System.out.println(line);
        }
        System.out.println("SUMMARY " + (wrong ? "wrong" : "typo") + " part " + part + "/" + parts + " " + new java.util.TreeMap<>(counts)
                + " seconds=" + (System.nanoTime() - start) / 1_000_000_000L + (repairRuns > 0 ? " avgMsPerMutant=" + repairNanos / repairRuns / 1_000_000 : ""));
    }

    private static List<SourceFile> files(Object value) {
        List<SourceFile> files = new ArrayList<>();
        for (Object o : (List<?>) value) {
            Map<?, ?> m = (Map<?, ?>) o;
            files.add(new SourceFile((String) m.get("name"), (String) m.get("content")));
        }
        return files;
    }

    private static Setup setup(Prog prog) {
        if (prog.kind.equals("challenge")) {
            String[] starter = ContentIndex.starter(prog.id);
            Map<String, String> given = new HashMap<>();
            for (int i = 0; i + 1 < starter.length; i += 2) {
                given.put(starter[i], starter[i + 1]);
            }
            return new Setup(Content.runGate(prog.id), given, f -> true, Set.of());
        }
        StepDef def = StepDef.parse(StepIndex.json(prog.id));
        StepSpec recording = StepSpec.recording(def);
        Gate gate = Harness.gate(recording, FeatureSet.of(Content.features(), recording.featuresUnlocked()));
        Map<String, String> given = new HashMap<>();
        for (SourceFile file : def.scaffold()) {
            given.put(file.name(), file.content());
        }
        Set<String> avoid = new HashSet<>();
        if (def.region() != null && StepDef.Region.TOKEN.equals(def.region().kind())) {
            avoid.add(def.region().given().trim());
        }
        return new Setup(gate, given, f -> Splice.check(def, f).isEmpty(), avoid);
    }

    private static void classify(String tag, List<SourceFile> base, List<SourceFile> typed, Prog prog, Setup setup, Map<String, Integer> counts,
            List<String> listed) {
        PlayerCompiler.Compilation first = COMPILER.compile(prog.wrapper, typed, setup.gate);
        if (first.ok()) {
            counts.merge("compilesAsTyped", 1, Integer::sum);
            return;
        }
        if (first.status() != farmbots.core.Status.COMPILE_ERROR) {
            counts.merge("gateErrorAsTyped", 1, Integer::sum);
            return;
        }
        Repairer.Result result = Repairer.repair(prog.wrapper, typed, first, f -> COMPILER.compile(prog.wrapper, f, setup.gate),
                new Repairer.Context(setup.given, setup.allowed, setup.avoid));
        String shown = diff(typed, base);
        if (result == null) {
            counts.merge("left", 1, Integer::sum);
            if (tag.startsWith("typo")) {
                listed.add("LEFT " + tag + " | " + shown + " | " + first.diagnostics().get(0).message().split("\n")[0]);
            }
        } else if (result.ask() != null) {
            boolean right = true;
            for (String option : result.ask().options()) {
                right &= text(apply(typed, result.ask(), option)).equals(text(base));
            }
            boolean oneRight = false;
            for (String option : result.ask().options()) {
                oneRight |= text(apply(typed, result.ask(), option)).equals(text(base));
            }
            counts.merge(oneRight ? "askedWithRightOption" : "askedWithoutRightOption", 1, Integer::sum);
            if (!oneRight) {
                listed.add("ASK-NO-RIGHT " + tag + " | " + shown + " | " + result.ask().options());
            }
        } else if (text(result.files()).equals(text(base))) {
            counts.merge("repairedExact", 1, Integer::sum);
        } else {
            counts.merge("repairedOther", 1, Integer::sum);
            listed.add("OTHER " + tag + " | typed " + shown + " | repaired " + diff(result.files(), base));
            if (tag.startsWith("wrong")) {
                // the step's own checks run on both programs afterwards (scripts/autocorrect/check-repaired.mjs)
                listed.add("CHK {\"id\":" + json(prog.id) + ",\"kind\":" + json(prog.kind) + ",\"wrapper\":" + json(prog.wrapper.wire()) + ",\"tag\":" + json(tag)
                        + ",\"wrong\":" + filesJson(base) + ",\"repaired\":" + filesJson(result.files()) + "}");
            }
        }
    }

    /** The first line of files that differs from base, with the base's line: what the typo is. */
    private static String diff(List<SourceFile> files, List<SourceFile> base) {
        for (int f = 0; f < files.size(); f++) {
            String[] a = files.get(f).content().split("\n", -1);
            String[] b = base.get(f).content().split("\n", -1);
            for (int i = 0; i < Math.max(a.length, b.length); i++) {
                String x = i < a.length ? a[i] : "";
                String y = i < b.length ? b[i] : "";
                if (!x.equals(y)) {
                    return "[" + files.get(f).name() + ":" + (i + 1) + "] " + x.trim() + "  (model: " + y.trim() + ")";
                }
            }
        }
        return "(same)";
    }

    private static List<SourceFile> apply(List<SourceFile> typed, Repairer.Ask ask, String option) {
        List<SourceFile> out = new ArrayList<>();
        for (SourceFile file : typed) {
            if (!file.name().equals(ask.file())) {
                out.add(file);
                continue;
            }
            String[] lines = file.content().split("\n", -1);
            String line = lines[ask.line() - 1];
            lines[ask.line() - 1] = line.substring(0, ask.col() - 1) + option + line.substring(ask.endCol() - 1);
            out.add(new SourceFile(file.name(), String.join("\n", lines)));
        }
        return out;
    }

    private static String json(String value) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : value.toCharArray()) {
            if (c == '"' || c == '\\') {
                out.append('\\').append(c);
            } else if (c == '\n') {
                out.append("\\n");
            } else if (c == '\r') {
                out.append("\\r");
            } else if (c == '\t') {
                out.append("\\t");
            } else if (c < 0x20) {
                out.append(String.format("\\u%04x", (int) c));
            } else {
                out.append(c);
            }
        }
        return out.append('"').toString();
    }

    private static String filesJson(List<SourceFile> files) {
        StringBuilder out = new StringBuilder("[");
        for (int i = 0; i < files.size(); i++) {
            out.append(i == 0 ? "" : ",").append("{\"name\":").append(json(files.get(i).name())).append(",\"content\":").append(json(files.get(i).content())).append('}');
        }
        return out.append(']').toString();
    }

    private static String text(List<SourceFile> files) {
        StringBuilder out = new StringBuilder();
        for (SourceFile file : files) {
            out.append(file.name()).append(':').append(file.content()).append('\n');
        }
        return out.toString();
    }

    // ------------------------------------------------------------ typos

    private static final Pattern WORD = Pattern.compile("[A-Za-z_][A-Za-z_0-9]*");

    /** Up to per typos of the lines the player types (the lines that are not given lines), chosen by a fixed seed. */
    private static List<List<SourceFile>> mutants(String seed, List<SourceFile> base, Map<String, String> given, int per) {
        List<List<SourceFile>> all = new ArrayList<>();
        for (int f = 0; f < base.size(); f++) {
            SourceFile file = base.get(f);
            Set<String> locked = new HashSet<>();
            String g = given.get(file.name());
            if (g != null) {
                for (String line : g.split("\n", -1)) {
                    locked.add(line);
                }
            }
            String[] lines = file.content().split("\n", -1);
            for (int l = 0; l < lines.length; l++) {
                String line = lines[l];
                if (line.isBlank() || locked.contains(line) || line.trim().startsWith("//") || line.trim().startsWith("*") || line.trim().startsWith("/*")) {
                    continue;
                }
                for (String changed : lineMutants(line)) {
                    String[] copy = lines.clone();
                    copy[l] = changed;
                    List<SourceFile> out = new ArrayList<>(base);
                    out.set(f, new SourceFile(file.name(), String.join("\n", copy)));
                    all.add(out);
                }
            }
        }
        java.util.Collections.shuffle(all, new Random(seed.hashCode()));
        return all.size() > per ? all.subList(0, per) : all;
    }

    private static List<String> lineMutants(String line) {
        List<String> out = new ArrayList<>();
        boolean inString = false;
        Matcher m = WORD.matcher(line);
        while (m.find()) {
            String word = m.group();
            int quotes = 0;
            for (int i = 0; i < m.start(); i++) {
                quotes += line.charAt(i) == '"' ? 1 : 0;
            }
            if (quotes % 2 == 1 || word.length() < 3) {
                continue;
            }
            int mid = word.length() / 2;
            out.add(line.substring(0, m.start()) + word.substring(0, mid) + word.substring(mid + 1) + line.substring(m.end()));
            out.add(line.substring(0, m.start()) + word.substring(0, 1) + word.charAt(1) + word.substring(1) + line.substring(m.end()));
            out.add(line.substring(0, m.start()) + word.substring(0, mid - 1) + word.charAt(mid) + word.charAt(mid - 1) + word.substring(mid + 1)
                    + line.substring(m.end()));
            char c = Character.toLowerCase(word.charAt(mid));
            int at = KEYS.indexOf(c);
            if (at >= 0) {
                char neighbour = KEYS.charAt(at + 1 < KEYS.length() && KEYS.charAt(at + 1) != ' ' ? at + 1 : at - 1);
                out.add(line.substring(0, m.start()) + word.substring(0, mid) + neighbour + word.substring(mid + 1) + line.substring(m.end()));
            }
            String caps = Character.isUpperCase(word.charAt(0)) ? Character.toLowerCase(word.charAt(0)) + word.substring(1)
                    : Character.toUpperCase(word.charAt(0)) + word.substring(1);
            out.add(line.substring(0, m.start()) + caps + line.substring(m.end()));
        }
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == ';' || c == ')') {
                out.add(line.substring(0, i) + line.substring(i + 1));
            }
            if (c == '(' && i + 1 < line.length() && line.charAt(i + 1) == ')') {
                out.add(line.substring(0, i) + line.substring(i + 2));
            }
        }
        return out;
    }
}
