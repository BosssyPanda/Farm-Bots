package farmbots.verify;

import farmbots.core.Diagnostic;
import farmbots.core.JsonOut;
import farmbots.core.Status;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Autocorrect (the owner's pick "Bossy fixes it", 23 Dec): when the player's files do not compile, repairs small typos
 * in what the player typed, so the program can run, and says what it changed. Only wrong or swapped letters, wrong
 * capitals, a missing ; ) ] or () and a missing } at the very end (never numbers, signs, quoted text, comments, an
 * extra (), a known word for another known word). A repair counts only when the whole repaired text then compiles and
 * passes the Gate (all or nothing, at most {@link #MAX_FIXES} fixes), and every candidate is proved by a recompile,
 * so javac itself decides which names are valid at that place. Lines equal to a line of the given code are never
 * touched. Two words that fit about equally well (within half an edit) make an ask instead of a repair; three or
 * more make no repair. The first-error rules are lexical (one tokenizer, one vocabulary of API, JDK and declared
 * names), not javac's scope, because a failed analyze() gives no usable scope.
 */
public final class Repairer {
    public static final int MAX_FIXES = 3;
    /** Recompiles one repair attempt may use, and its time: past either, no repair. */
    static final int MAX_COMPILES = 80;
    static final long MAX_NANOS = 4_000_000_000L;
    private static final double HALF = 0.5;
    /** Names longer than this are never repaired. */
    static final int MAX_NAME = 64;
    /** Unknown names looked at per state, and candidates kept per name. */
    static final int MAX_WORDS = 8;
    static final int MAX_CANDIDATES = 6;

    /** What the repair needs to know besides the files. given: the code the player got, by file name (null: none); allowed: the step's own edit rule on the repaired files; avoidAsk: words an ask may not offer. */
    public record Context(Map<String, String> given, Predicate<List<SourceFile>> allowed, Set<String> avoidAsk) {
        public static final Context NONE = new Context(Map.of(), files -> true, Set.of());
    }

    public record Fix(String file, int line, int col, int endCol, String from, String to) {
    }

    public record Ask(String file, int line, int col, int endCol, String from, List<String> options) {
    }

    /** files: the repaired files (all of them); fixes: in text order; ask: a question instead of a repair (then fixes is empty and files is the typed text). */
    public record Result(List<SourceFile> files, List<SourceFile> changed, List<Fix> fixes, Ask ask, PlayerCompiler.Compilation compilation) {
        /** The reply fields, as JSON members without braces: fixes and repaired, or ask. */
        public String json() {
            StringBuilder out = new StringBuilder();
            if (ask != null) {
                out.append("\"ask\":{\"file\":");
                JsonOut.string(out, ask.file()).append(",\"line\":").append(ask.line()).append(",\"col\":").append(ask.col())
                        .append(",\"endCol\":").append(ask.endCol()).append(",\"from\":");
                JsonOut.string(out, ask.from()).append(",\"options\":[");
                for (int i = 0; i < ask.options().size(); i++) {
                    JsonOut.string(out.append(i == 0 ? "" : ","), ask.options().get(i));
                }
                return out.append("]}").toString();
            }
            out.append("\"fixes\":[");
            for (int i = 0; i < fixes.size(); i++) {
                Fix fix = fixes.get(i);
                out.append(i == 0 ? "" : ",").append("{\"file\":");
                JsonOut.string(out, fix.file()).append(",\"line\":").append(fix.line()).append(",\"col\":").append(fix.col())
                        .append(",\"endCol\":").append(fix.endCol()).append(",\"from\":");
                JsonOut.string(out, fix.from()).append(",\"to\":");
                JsonOut.string(out, fix.to()).append('}');
            }
            out.append("],\"repaired\":[");
            for (int i = 0; i < changed.size(); i++) {
                out.append(i == 0 ? "" : ",").append("{\"name\":");
                JsonOut.string(out, changed.get(i).name()).append(",\"content\":");
                JsonOut.string(out, changed.get(i).content()).append('}');
            }
            return out.append(']').toString();
        }
    }

    // ---------------------------------------------------------------- vocabulary

    private static final Set<String> KEYWORDS = Set.of("abstract", "boolean", "break", "byte", "case", "catch", "char", "class", "continue", "default",
            "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "if", "implements", "import", "instanceof", "int",
            "interface", "long", "new", "null", "package", "private", "protected", "public", "return", "short", "static", "super", "switch", "this",
            "throw", "throws", "try", "void", "while", "true", "false", "var", "record", "String", "length");
    private static final Set<String> STATEMENT_START = Set.of("if", "else", "for", "while", "do", "return", "switch", "break", "continue", "try",
            "catch", "finally", "throw", "new", "int", "double", "boolean", "char", "long", "String");

    /** Type names, and member names (methods, fields, constants), of farmbots.api and the allowlisted JDK types. */
    private record Vocabulary(Set<String> types, Set<String> members, Map<String, Set<String>> byType) {
    }

    private static final class Holder {
        static final Vocabulary VOCABULARY = buildVocabulary();

        private Holder() {
        }
    }

    private static Vocabulary vocabulary() {
        return Holder.VOCABULARY;
    }

    private static Vocabulary buildVocabulary() {
        Set<String> types = new TreeSet<>();
        Set<String> members = new TreeSet<>();
        Map<String, Set<String>> byType = new HashMap<>();
        for (Class<?> type : List.of(farmbots.api.Drone.class, farmbots.api.Farm.class, farmbots.api.Crop.class, farmbots.api.Direction.class,
                farmbots.api.Tile.class, farmbots.api.Shelf.class, farmbots.api.Ledger.class)) {
            types.add(type.getSimpleName());
            reflect(type, members);
            Set<String> own = new TreeSet<>();
            reflect(type, own);
            byType.put(type.getSimpleName(), Set.copyOf(own));
        }
        for (AllowList.TypeRule rule : AllowList.STANDARD.rules()) {
            String simple = rule.type().substring(rule.type().lastIndexOf('.') + 1);
            if (rule.nameable()) {
                types.add(simple);
            }
            if (rule.allMembers()) {
                try {
                    reflect(Class.forName(rule.type()), members);
                    Set<String> own = new TreeSet<>();
                    reflect(Class.forName(rule.type()), own);
                    byType.put(simple, Set.copyOf(own));
                } catch (ClassNotFoundException | LinkageError e) {
                    // a type this JVM lacks: its members are simply not offered
                }
            } else {
                Set<String> own = new TreeSet<>();
                for (String member : rule.members()) {
                    if (!member.startsWith("<")) {
                        members.add(member);
                        own.add(member);
                    }
                }
                byType.put(simple, Set.copyOf(own));
            }
        }
        members.add("out");
        members.add("println");
        members.add("print");
        members.add("length");
        return new Vocabulary(Set.copyOf(types), Set.copyOf(members), Map.copyOf(byType));
    }

    private static void reflect(Class<?> type, Set<String> members) {
        try {
            for (Method method : type.getMethods()) {
                if (Modifier.isPublic(method.getModifiers()) && !method.getName().startsWith("lambda$")) {
                    members.add(method.getName());
                }
            }
            for (Field field : type.getFields()) {
                members.add(field.getName());
            }
        } catch (RuntimeException | LinkageError e) {
            // nothing to offer from this type
        }
    }

    // ---------------------------------------------------------------- edit distance

    /** Damerau-Levenshtein (adjacent swap = 1) of a and b, exact case. */
    static int distance(String a, String b, boolean ignoreCase) {
        String x = ignoreCase ? a.toLowerCase(Locale.ROOT) : a;
        String y = ignoreCase ? b.toLowerCase(Locale.ROOT) : b;
        int[][] d = new int[x.length() + 1][y.length() + 1];
        for (int i = 0; i <= x.length(); i++) {
            d[i][0] = i;
        }
        for (int j = 0; j <= y.length(); j++) {
            d[0][j] = j;
        }
        for (int i = 1; i <= x.length(); i++) {
            for (int j = 1; j <= y.length(); j++) {
                int cost = x.charAt(i - 1) == y.charAt(j - 1) ? 0 : 1;
                int best = Math.min(Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1), d[i - 1][j - 1] + cost);
                if (i > 1 && j > 1 && x.charAt(i - 1) == y.charAt(j - 2) && x.charAt(i - 2) == y.charAt(j - 1)) {
                    best = Math.min(best, d[i - 2][j - 2] + 1);
                }
                d[i][j] = best;
            }
        }
        return d[x.length()][y.length()];
    }

    /** The cost of typing typed for word: edits, plus half an edit when the capitals are wrong too; or -1 when beyond the limit. */
    static double cost(String typed, String word) {
        int letters = word.length();
        // by the length of the right name: up to 3 letters only capitals (and Java's own words, 1 edit); 4 to 7 letters 1 edit; 8 or more 2
        int limit = letters >= 8 ? 2 : letters >= 4 ? 1 : KEYWORDS.contains(word) ? 1 : 0;
        if (typed.length() > MAX_NAME || letters > MAX_NAME || Math.abs(typed.length() - letters) > limit) {
            return -1;
        }
        String a = typed.toLowerCase(Locale.ROOT);
        String b = word.toLowerCase(Locale.ROOT);
        if (Math.abs(a.length() - b.length()) >= 2 && (a.startsWith(b) || b.startsWith(a) || a.endsWith(b) || b.endsWith(a))) {
            // a name with 2 or more letters cut off or added (machine, machineGb) is another name, not a slip of the pen
            return -1;
        }
        if (a.equals(b + "s") || b.equals(a + "s") || a.equals(b + "es") || b.equals(a + "es")) {
            // singular and plural are two names (stage, stages), never a slip of the pen
            return -1;
        }
        int edits = distance(typed, word, true);
        if (edits > limit || typed.equals(word)) {
            return -1;
        }
        boolean capitals = distance(typed, word, false) > edits;
        if (edits == 0) {
            return HALF;
        }
        return edits + (capitals ? HALF : 0);
    }

    // ---------------------------------------------------------------- tokens

    private record Token(char kind, int start, int end, String text) {
        static final char ID = 'i';
        static final char OTHER = 'o';
        static final char NUM = 'n';
        static final char TEXT = 't';
    }

    private static List<Token> tokens(String text) {
        List<Token> out = new ArrayList<>();
        int i = 0;
        int n = text.length();
        while (i < n) {
            char c = text.charAt(i);
            if (Character.isWhitespace(c)) {
                i++;
            } else if (c == '/' && i + 1 < n && text.charAt(i + 1) == '/') {
                while (i < n && text.charAt(i) != '\n' && text.charAt(i) != '\r') {
                    i++;
                }
            } else if (c == '/' && i + 1 < n && text.charAt(i + 1) == '*') {
                int close = text.indexOf("*/", i + 2);
                i = close < 0 ? n : close + 2;
            } else if (c == '"' || c == '\'') {
                int j = i + 1;
                while (j < n && text.charAt(j) != c && text.charAt(j) != '\n') {
                    j += text.charAt(j) == '\\' ? 2 : 1;
                }
                j = Math.min(n, j + 1);
                out.add(new Token(Token.TEXT, i, j, text.substring(i, j)));
                i = j;
            } else if (Character.isJavaIdentifierStart(c)) {
                int j = i + 1;
                while (j < n && Character.isJavaIdentifierPart(text.charAt(j))) {
                    j++;
                }
                out.add(new Token(Token.ID, i, j, text.substring(i, j)));
                i = j;
            } else if (Character.isDigit(c)) {
                int j = i + 1;
                while (j < n && (Character.isLetterOrDigit(text.charAt(j)) || text.charAt(j) == '.' && j + 1 < n && Character.isDigit(text.charAt(j + 1)))) {
                    j++;
                }
                out.add(new Token(Token.NUM, i, j, text.substring(i, j)));
                i = j;
            } else {
                out.add(new Token(Token.OTHER, i, i + 1, String.valueOf(c)));
                i++;
            }
        }
        return out;
    }

    /** Whether the > at index closes a generic type such as List<Integer>: a < with a capitalised name before it, a few tokens back. */
    private static boolean closesGeneric(List<Token> tokens, int index) {
        if (!tokens.get(index).text().equals(">")) {
            return false;
        }
        for (int j = index - 1; j >= 1 && j >= index - 8; j--) {
            String text = tokens.get(j).text();
            if (text.equals("<")) {
                return isTypeLike(tokens.get(j - 1));
            }
            if (!(tokens.get(j).kind() == Token.ID || text.equals(",") || text.equals("[") || text.equals("]") || text.equals("?"))) {
                return false;
            }
        }
        return false;
    }

    private static boolean isTypeLike(Token t) {
        return t.kind() == Token.ID && (Character.isUpperCase(t.text().charAt(0)) || Set.of("int", "double", "boolean", "char", "long", "float",
                "byte", "short", "var", "void").contains(t.text()));
    }

    /** Names the text declares: after a type (or ] or >), before = ; , ) : [ (, and after class, interface, enum, record. */
    private static Set<String> declared(List<List<Token>> files) {
        Set<String> names = new HashSet<>();
        for (List<Token> tokens : files) {
            for (int i = 1; i < tokens.size(); i++) {
                Token t = tokens.get(i);
                if (t.kind() != Token.ID) {
                    continue;
                }
                Token before = tokens.get(i - 1);
                boolean afterKind = before.kind() == Token.ID && Set.of("class", "interface", "enum", "record").contains(before.text());
                boolean afterType = isTypeLike(before) || before.text().equals("]") || closesGeneric(tokens, i - 1)
                        || (before.kind() == Token.ID && KEYWORDS.contains(before.text()) && !Set.of("return", "new", "else", "throw", "case").contains(before.text()));
                Token after = i + 1 < tokens.size() ? tokens.get(i + 1) : null;
                boolean afterOk = after != null && Set.of("=", ";", ",", ")", ":", "[", "(").contains(after.text());
                if (afterKind || (afterType && afterOk && !(before.kind() == Token.ID && Set.of("return", "new").contains(before.text())))) {
                    names.add(t.text());
                }
            }
        }
        return names;
    }

    // ---------------------------------------------------------------- state

    /** One change: file index, [start, end) in the text at the time, the new text. */
    private record Edit(int file, int start, int end, String to, boolean follower) {
        Edit(int file, int start, int end, String to) {
            this(file, start, end, to, false);
        }

        int delta() {
            return to.length() - (end - start);
        }
    }

    /** One candidate of a slot: the edits (from the highest start down), the word shown, and its cost. */
    private record Candidate(List<Edit> edits, String word, double cost) {
    }

    /** The decision at one place: its anchor token and the candidates. */
    private record Slot(int file, int start, int end, String from, List<Candidate> candidates, boolean brackets) {
        Slot(int file, int start, int end, String from, List<Candidate> candidates) {
            this(file, start, end, from, candidates, false);
        }
    }

    private abstract static class Outcome {
    }

    private static final class Success extends Outcome {
        final List<Edit> edits;
        final PlayerCompiler.Compilation compilation;

        Success(List<Edit> edits, PlayerCompiler.Compilation compilation) {
            this.edits = edits;
            this.compilation = compilation;
        }
    }

    private static final class Asking extends Outcome {
        final Ask ask;

        Asking(Ask ask) {
            this.ask = ask;
        }
    }

    private static final Outcome FAIL = new Outcome() {
    };

    private record State(List<String> texts, List<Edit> applied) {
        State apply(List<Edit> edits) {
            List<String> next = new ArrayList<>(texts);
            List<Edit> all = new ArrayList<>(applied);
            for (Edit edit : edits) {
                String t = next.get(edit.file());
                next.set(edit.file(), t.substring(0, edit.start()) + edit.to() + t.substring(edit.end()));
                all.add(edit);
            }
            return new State(next, all);
        }
    }

    // ---------------------------------------------------------------- the repair

    private final Wrapper wrapper;
    private final List<SourceFile> typed;
    private final Function<List<SourceFile>, PlayerCompiler.Compilation> compile;
    private final Context context;
    private final Map<String, PlayerCompiler.Compilation> cache = new HashMap<>();
    private final Vocabulary vocabulary = vocabulary();
    private final long deadline = System.nanoTime() + MAX_NANOS;
    private int compiles;
    private boolean exhausted;

    private Repairer(Wrapper wrapper, List<SourceFile> typed, Function<List<SourceFile>, PlayerCompiler.Compilation> compile, Context context) {
        this.wrapper = wrapper;
        this.typed = typed;
        this.compile = compile;
        this.context = context;
    }

    /**
     * The repair of files that did not compile (first is that compile_error), or null when nothing can be repaired or asked.
     * compile compiles files through the request's Gate.
     */
    public static Result repair(Wrapper wrapper, List<SourceFile> files, PlayerCompiler.Compilation first,
            Function<List<SourceFile>, PlayerCompiler.Compilation> compile, Context context) {
        if (first.status() != Status.COMPILE_ERROR || first.diagnostics().isEmpty()) {
            return null;
        }
        Repairer repairer = new Repairer(wrapper, files, compile, context);
        List<String> texts = new ArrayList<>();
        for (SourceFile file : files) {
            texts.add(file.content());
        }
        repairer.cache.put(key(texts), first);
        Outcome outcome = repairer.solve(new State(texts, List.of()), MAX_FIXES);
        if (outcome instanceof Asking asking) {
            return new Result(files, List.of(), List.of(), asking.ask, first);
        }
        if (outcome instanceof Success success && !success.edits.isEmpty()) {
            return repairer.result(success);
        }
        return null;
    }

    private static String key(List<String> texts) {
        return String.join("\u0000", texts);
    }

    private boolean late() {
        if (System.nanoTime() > deadline) {
            exhausted = true;
        }
        return exhausted;
    }

    private PlayerCompiler.Compilation compiled(List<String> texts) {
        String key = key(texts);
        PlayerCompiler.Compilation known = cache.get(key);
        if (known != null) {
            return known;
        }
        if (compiles >= MAX_COMPILES || System.nanoTime() > deadline) {
            exhausted = true;
            return null;
        }
        compiles++;
        List<SourceFile> files = new ArrayList<>();
        for (int i = 0; i < texts.size(); i++) {
            files.add(new SourceFile(typed.get(i).name(), texts.get(i)));
        }
        PlayerCompiler.Compilation result = compile.apply(files);
        cache.put(key, result);
        return result;
    }

    private Outcome solve(State state, int fixesLeft) {
        PlayerCompiler.Compilation comp = compiled(state.texts());
        if (comp == null) {
            return FAIL;
        }
        if (comp.ok()) {
            List<SourceFile> files = new ArrayList<>();
            for (int i = 0; i < state.texts().size(); i++) {
                files.add(new SourceFile(typed.get(i).name(), state.texts().get(i)));
            }
            return context.allowed().test(files) ? new Success(List.of(), comp) : FAIL;
        }
        if (comp.status() != Status.COMPILE_ERROR || fixesLeft == 0) {
            return FAIL;
        }
        List<Slot> slotList = slots(state, comp);
        if (late()) {
            return FAIL;
        }
        for (Slot slot : slotList) {
            List<Candidate> worked = new ArrayList<>();
            List<Outcome> outcomes = new ArrayList<>();
            for (Candidate candidate : slot.candidates()) {
                if (fixesLeft < 1) {
                    continue;
                }
                State next = state.apply(candidate.edits());
                if (slot.brackets() && !progress(comp, compiled(next.texts()))) {
                    if (exhausted) {
                        return FAIL;
                    }
                    continue;
                }
                Outcome sub = solve(next, fixesLeft - 1);
                if (exhausted) {
                    return FAIL;
                }
                if (sub != FAIL) {
                    worked.add(candidate);
                    outcomes.add(sub);
                }
            }
            if (worked.isEmpty()) {
                continue;
            }
            return decide(state, slot, worked, outcomes);
        }
        return FAIL;
    }

    /** Whether the compile after a candidate is ok or fails later in the text than before: a bracket put in the wrong place does not move the error. */
    private static boolean progress(PlayerCompiler.Compilation before, PlayerCompiler.Compilation after) {
        if (after == null) {
            return false;
        }
        if (after.ok()) {
            return true;
        }
        Diagnostic a = before.diagnostics().get(0);
        Diagnostic b = after.diagnostics().get(0);
        if (b.line() == 0 || !java.util.Objects.equals(a.file(), b.file())) {
            return false;
        }
        return b.line() > a.line() || b.line() == a.line() && b.col() > a.col();
    }

    private Outcome decide(State state, Slot slot, List<Candidate> worked, List<Outcome> outcomes) {
        if (slot.brackets() && worked.size() > 1) {
            return FAIL;
        }
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < worked.size(); i++) {
            order.add(i);
        }
        order.sort(Comparator.comparingDouble(i -> worked.get(i).cost()));
        int top = order.get(0);
        // Only the capital letters are wrong (moveeast, sumXy): that is the word, whatever else is near.
        String now = state.texts().get(slot.file()).substring(slot.start(), slot.end());
        if (worked.get(top).word().equalsIgnoreCase(now) && worked.stream().filter(candidate -> candidate.word().equalsIgnoreCase(now)).count() == 1) {
            return prefix(worked.get(top), outcomes.get(top));
        }
        boolean sole = worked.size() == 1;
        boolean tie = !sole && worked.get(order.get(1)).cost() - worked.get(top).cost() <= HALF;
        int twin = sole ? -1 : twinOf(worked, order, top);
        if (!tie && twin < 0) {
            return prefix(worked.get(top), outcomes.get(top));
        }
        if (tie && worked.size() > 2 && worked.get(order.get(2)).cost() - worked.get(top).cost() <= HALF && twin < 0) {
            return FAIL;
        }
        int second = twin >= 0 ? twin : order.get(1);
        List<String> options = List.of(worked.get(top).word(), worked.get(second).word());
        for (String option : options) {
            if (context.avoidAsk().contains(option)) {
                return FAIL;
            }
        }
        return new Asking(askAt(state, slot, options));
    }

    /** The index of the candidate that is the twin of the top one (East and West, North and South), when both are within 2 edits; else -1. */
    private static int twinOf(List<Candidate> worked, List<Integer> order, int top) {
        String word = worked.get(top).word();
        String twin = twinWord(word);
        if (twin == null || worked.get(top).cost() > 2) {
            return -1;
        }
        for (int i : order) {
            if (i != top && worked.get(i).word().equals(twin) && worked.get(i).cost() <= 2) {
                return i;
            }
        }
        return -1;
    }

    private static final List<List<String>> TWINS = List.of(List.of("east", "west"), List.of("north", "south"));

    private static String twinWord(String word) {
        String lower = word.toLowerCase(Locale.ROOT);
        for (List<String> pair : TWINS) {
            for (int side = 0; side < 2; side++) {
                int at = lower.indexOf(pair.get(side));
                if (at >= 0 && at + pair.get(side).length() == lower.length()) {
                    String other = pair.get(1 - side);
                    String rest = word.substring(0, at);
                    String tail = word.substring(at);
                    String cased = Character.isUpperCase(tail.charAt(0)) ? Character.toUpperCase(other.charAt(0)) + other.substring(1) : other;
                    if (tail.equals(tail.toUpperCase(Locale.ROOT))) {
                        cased = other.toUpperCase(Locale.ROOT);
                    }
                    return rest + cased;
                }
            }
        }
        return null;
    }

    private Outcome prefix(Candidate candidate, Outcome sub) {
        if (sub instanceof Success success) {
            List<Edit> edits = new ArrayList<>(candidate.edits());
            edits.addAll(success.edits);
            return new Success(edits, success.compilation);
        }
        return sub;
    }

    // ---------------------------------------------------------------- the question

    private Ask askAt(State state, Slot slot, List<String> options) {
        int start = slot.start();
        int end = slot.end();
        // back to the typed text: undo every edit applied so far
        for (int k = state.applied().size() - 1; k >= 0; k--) {
            Edit edit = state.applied().get(k);
            if (edit.file() != slot.file()) {
                continue;
            }
            int after = edit.start() + edit.to().length();
            if (start >= after) {
                start -= edit.delta();
                end -= edit.delta();
            } else if (start >= edit.start()) {
                start = edit.start();
                end = Math.min(end, start + 0);
            }
        }
        String original = typed.get(slot.file()).content();
        end = Math.max(end, start);
        SourceMap map = new SourceMap(original, 0);
        SourceMap.Position at = map.position(start);
        String from = original.substring(Math.min(start, original.length()), Math.min(end, original.length()));
        return new Ask(typed.get(slot.file()).name(), at.line(), at.col(), at.col() + from.length(), from, options);
    }

    // ---------------------------------------------------------------- the result

    private Result result(Success success) {
        List<Edit> applied = success.edits;
        List<String> texts = new ArrayList<>();
        for (SourceFile file : typed) {
            texts.add(file.content());
        }
        for (Edit edit : applied) {
            String t = texts.get(edit.file());
            texts.set(edit.file(), t.substring(0, edit.start()) + edit.to() + t.substring(edit.end()));
        }
        // each edit's place in the final text: shift it by the later edits that sit before it
        List<Fix> fixes = new ArrayList<>();
        List<int[]> places = new ArrayList<>();
        for (int k = 0; k < applied.size(); k++) {
            Edit edit = applied.get(k);
            int start = edit.start();
            for (int m = k + 1; m < applied.size(); m++) {
                Edit later = applied.get(m);
                if (later.file() == edit.file() && later.start() <= start) {
                    start += later.delta();
                }
            }
            places.add(new int[] {k, edit.file(), start});
        }
        places.sort(Comparator.<int[]>comparingInt(p -> p[1]).thenComparingInt(p -> p[2]));
        for (int[] place : places) {
            Edit edit = applied.get(place[0]);
            if (edit.follower()) {
                continue;
            }
            String finalText = texts.get(edit.file());
            SourceMap.Position at = new SourceMap(finalText, 0).position(place[2]);
            String from = originalFrom(edit);
            fixes.add(new Fix(typed.get(edit.file()).name(), at.line(), at.col(), at.col() + edit.to().length(), from, edit.to()));
        }
        List<SourceFile> all = new ArrayList<>();
        List<SourceFile> changed = new ArrayList<>();
        for (int i = 0; i < typed.size(); i++) {
            SourceFile file = new SourceFile(typed.get(i).name(), texts.get(i));
            all.add(file);
            if (!texts.get(i).equals(typed.get(i).content())) {
                changed.add(file);
            }
        }
        return new Result(all, changed, fixes, null, success.compilation);
    }

    /** The text an edit replaced, as it stood when it was applied (only for edits made on untouched text; later edits do not overlap). */
    private final Map<Edit, String> replaced = new HashMap<>();

    private String originalFrom(Edit edit) {
        return replaced.getOrDefault(edit, "");
    }

    // ---------------------------------------------------------------- slots

    private List<Slot> slots(State state, PlayerCompiler.Compilation comp) {
        List<Slot> slots = new ArrayList<>();
        List<List<Token>> tokenLists = new ArrayList<>();
        for (String text : state.texts()) {
            tokenLists.add(tokens(text));
        }
        Set<String> declaredNames = declared(tokenLists);
        Set<String> known = new HashSet<>(declaredNames);
        if (wrapper == Wrapper.STRATEGY_BODY) {
            known.add("drone");
            known.add("farm");
        }
        known.addAll(KEYWORDS);
        known.addAll(vocabulary.types());
        known.addAll(vocabulary.members());
        Map<String, List<Edit>> index = new HashMap<>();
        for (int f = 0; f < tokenLists.size(); f++) {
            for (Token token : tokenLists.get(f)) {
                if (token.kind() == Token.ID && token.text().length() <= MAX_NAME) {
                    index.computeIfAbsent(token.text(), k -> new ArrayList<>()).add(new Edit(f, token.start(), token.end(), token.text()));
                }
            }
        }
        int words = 0;
        for (int f = 0; f < state.texts().size() && words < MAX_WORDS; f++) {
            String text = state.texts().get(f);
            Set<String> locked = lockedLines(typed.get(f).name(), text);
            List<Token> tokens = tokenLists.get(f);
            for (int i = 0; i < tokens.size() && words < MAX_WORDS; i++) {
                if (late()) {
                    return List.of();
                }
                Token t = tokens.get(i);
                if (t.kind() != Token.ID || t.text().length() > MAX_NAME || known.contains(t.text()) || t.text().length() < 2) {
                    continue;
                }
                if (isLocked(text, t.start(), locked)) {
                    // given code uses a name the player's own declaration spells otherwise: the typo is in the declaration
                    Slot slot = declarationSlot(state, t.text(), declaredNames, index);
                    if (slot != null && slots.stream().noneMatch(x -> x.start() == slot.start() && x.file() == slot.file())) {
                        slots.add(slot);
                    }
                    continue;
                }
                words++;
                Slot slot = wordSlot(state, f, tokens, i, declaredNames, index);
                if (slot != null) {
                    slots.add(slot);
                }
            }
        }
        int seen = 0;
        Set<String> places = new HashSet<>();
        for (Diagnostic diagnostic : comp.diagnostics()) {
            if (seen >= 3) {
                break;
            }
            int f = fileIndex(diagnostic.file());
            if (f < 0 || diagnostic.line() == 0) {
                continue;
            }
            String place = diagnostic.file() + ":" + diagnostic.line() + ":" + diagnostic.col() + ":" + diagnostic.code();
            if (!places.add(place)) {
                continue;
            }
            seen++;
            Slot slot = diagnosticSlot(state, f, diagnostic, tokenLists.get(f), declaredNames, index);
            if (slot != null) {
                slots.add(slot);
            }
        }
        return slots;
    }

    private int fileIndex(String name) {
        for (int i = 0; i < typed.size(); i++) {
            if (typed.get(i).name().equals(name)) {
                return i;
            }
        }
        return -1;
    }

    private final Map<String, Set<String>> lockCache = new HashMap<>();

    private Set<String> lockedLines(String file, String text) {
        return lockCache.computeIfAbsent(file, this::givenLines);
    }

    private Set<String> givenLines(String file) {
        String given = context.given().get(file);
        Set<String> lines = new HashSet<>();
        if (given != null) {
            for (String line : given.split("\\R", -1)) {
                if (!line.isBlank()) {
                    lines.add(line);
                }
            }
        }
        return lines;
    }

    private static boolean isLocked(String text, int offset, Set<String> lockedLines) {
        if (lockedLines.isEmpty()) {
            return false;
        }
        int start = text.lastIndexOf('\n', offset - 1) + 1;
        int end = text.indexOf('\n', offset);
        String line = text.substring(start, end < 0 ? text.length() : end);
        if (line.endsWith("\r")) {
            line = line.substring(0, line.length() - 1);
        }
        return lockedLines.contains(line);
    }

    private Slot declarationSlot(State state, String used, Set<String> declaredNames, Map<String, List<Edit>> uses) {
        List<Candidate> candidates = new ArrayList<>();
        Edit anchor = null;
        for (String name : declaredNames) {
            double cost = cost(name, used);
            List<Edit> places = uses.get(name);
            if (cost < 0 || places == null || name.equals(used)) {
                continue;
            }
            List<Edit> edits = renameOnly(state, places, used);
            if (edits == null) {
                continue;
            }
            for (Edit edit : edits) {
                replaced.put(edit, state.texts().get(edit.file()).substring(edit.start(), edit.end()));
            }
            candidates.add(new Candidate(edits, used, cost));
            anchor = places.get(0);
        }
        if (candidates.size() != 1) {
            return null;
        }
        return new Slot(anchor.file(), anchor.start(), anchor.end(), state.texts().get(anchor.file()).substring(anchor.start(), anchor.end()), candidates);
    }

    private Set<String> implicit() {
        return wrapper == Wrapper.STRATEGY_BODY ? Set.of("drone", "farm") : Set.of();
    }

    private Slot wordSlot(State state, int f, List<Token> tokens, int index, Set<String> declaredNames, Map<String, List<Edit>> uses) {
        Token t = tokens.get(index);
        Token before = index > 0 ? tokens.get(index - 1) : null;
        Token after = index + 1 < tokens.size() ? tokens.get(index + 1) : null;
        boolean member = before != null && before.text().equals(".");
        boolean statementStart = before == null || Set.of(";", "{", "}").contains(before.text());
        Set<String> pool = new LinkedHashSet<>();
        Token qualifier = member && index >= 2 ? tokens.get(index - 2) : null;
        if (member && qualifier != null && qualifier.kind() == Token.ID && vocabulary.byType().containsKey(qualifier.text())
                && !declaredNames.contains(qualifier.text())) {
            // after Crop. only the names of Crop count
            pool.addAll(vocabulary.byType().get(qualifier.text()));
        } else if (member) {
            pool.addAll(vocabulary.members());
            pool.addAll(declaredNames);
            pool.addAll(implicit());
        } else if (after != null && after.text().equals(".")) {
            // before a . only a name that can have members stands there
            pool.addAll(vocabulary.types());
            pool.addAll(declaredNames);
            pool.addAll(implicit());
        } else {
            pool.addAll(KEYWORDS);
            pool.addAll(vocabulary.types());
            pool.addAll(declaredNames);
            pool.addAll(implicit());
            if (after != null && after.text().equals("(")) {
                pool.addAll(vocabulary.members());
            }
        }
        List<Candidate> candidates = new ArrayList<>();
        List<String> sisters = new ArrayList<>();
        String inside = member ? null : enclosingMethod(tokens, index);
        boolean typeName = !member && t.text().equals("integer") && after != null && (after.kind() == Token.ID || after.text().equals("["));
        for (String word : pool) {
            if (late()) {
                return null;
            }
            double cost = cost(t.text(), word);
            if (cost < 0 && !word.equals(t.text()) && sisterCost(t.text(), word) >= 0) {
                sisters.add(word);
            }
            if (cost < 0 || word.equals(t.text())) {
                continue;
            }
            if (!member && KEYWORDS.contains(word) && !statementStart && STATEMENT_START.contains(word) && Set.of("if", "else", "for", "while", "do",
                    "return", "switch", "break", "continue", "try", "catch", "finally", "throw").contains(word)) {
                continue;
            }
            if (word.equals(inside) || typeName && word.equals("Integer")) {
                // a name is never repaired into the method its line stands in (it would call itself), and integer written as a type is int
                continue;
            }
            Candidate candidate = candidate(state, f, t, word, cost, declaredNames, uses);
            if (candidate != null) {
                candidates.add(candidate);
            }
        }
        if (typeName) {
            Candidate candidate = candidate(state, f, t, "int", HALF, declaredNames, uses);
            if (candidate != null) {
                candidates.add(candidate);
            }
        }
        if (!candidates.isEmpty()) {
            // singular and plural are two names, so one never stands in for the other alone; but beside a word that is further away, it is the nearer
            for (String word : sisters) {
                if (!word.equals(inside)) {
                    Candidate candidate = candidate(state, f, t, word, sisterCost(t.text(), word), declaredNames, uses);
                    if (candidate != null) {
                        candidates.add(candidate);
                    }
                }
            }
        }
        if (candidates.isEmpty()) {
            return null;
        }
        candidates.sort(Comparator.comparingDouble(Candidate::cost));
        if (candidates.size() > MAX_CANDIDATES) {
            candidates = new ArrayList<>(candidates.subList(0, MAX_CANDIDATES));
        }
        return new Slot(f, t.start(), t.end(), t.text(), candidates);
    }

    /** One candidate word for the typed token t, with the edits that make it so (a rename of a declared name); null when no edit can be made. */
    private Candidate candidate(State state, int f, Token t, String word, double cost, Set<String> declaredNames, Map<String, List<Edit>> uses) {
        List<Edit> edits = declaredNames.contains(word) ? renameEdits(state, t, word, uses) : List.of(new Edit(f, t.start(), t.end(), word));
        if (edits == null || edits.isEmpty()) {
            return null;
        }
        for (Edit edit : edits) {
            replaced.put(edit, state.texts().get(edit.file()).substring(edit.start(), edit.end()));
        }
        return new Candidate(edits, word, cost);
    }

    /** The cost of typing typed for word when they are singular and plural of each other (packTimes, packTime), or -1 when they are not. */
    static double sisterCost(String typed, String word) {
        String a = typed.toLowerCase(Locale.ROOT);
        String b = word.toLowerCase(Locale.ROOT);
        if (!(a.equals(b + "s") || b.equals(a + "s") || a.equals(b + "es") || b.equals(a + "es")) || typed.length() > MAX_NAME || word.length() > MAX_NAME) {
            return -1;
        }
        int edits = distance(typed, word, true);
        return edits + (distance(typed, word, false) > edits ? HALF : 0);
    }

    private static final Set<String> CONTROL = Set.of("if", "for", "while", "switch", "catch", "try", "synchronized");

    /** The name of the method whose body holds the token at index, or null: the nearest { before it that opens a method, outside the blocks already closed. */
    private static String enclosingMethod(List<Token> tokens, int index) {
        int closed = 0;
        for (int i = index - 1; i >= 0; i--) {
            Token token = tokens.get(i);
            if (token.kind() != Token.OTHER) {
                continue;
            }
            if (token.text().equals("}")) {
                closed++;
            } else if (token.text().equals("{")) {
                if (closed > 0) {
                    closed--;
                    continue;
                }
                String name = methodNamed(tokens, i);
                if (name != null) {
                    return name;
                }
            }
        }
        return null;
    }

    /** The method name of a head ending with ) just before the { at brace, or null when the block is another kind (if, for, class ...). */
    private static String methodNamed(List<Token> tokens, int brace) {
        int i = brace - 1;
        if (i < 0 || !tokens.get(i).text().equals(")")) {
            return null;
        }
        int open = 0;
        for (; i >= 0; i--) {
            String text = tokens.get(i).text();
            if (tokens.get(i).kind() != Token.OTHER) {
                continue;
            }
            if (text.equals(")")) {
                open++;
            } else if (text.equals("(")) {
                open--;
                if (open == 0) {
                    break;
                }
            }
        }
        if (i < 1) {
            return null;
        }
        Token name = tokens.get(i - 1);
        return name.kind() == Token.ID && !CONTROL.contains(name.text()) ? name.text() : null;
    }

    /**
     * The edits that make the typed name t and the declared name word one name (rule 7): the form that stands less often is
     * the typo, the later one when they stand equally often. From the highest start down; null when a place that has to
     * change is given code.
     */
    private List<Edit> renameEdits(State state, Token t, String word, Map<String, List<Edit>> uses) {
        List<Edit> typedUses = uses.getOrDefault(t.text(), List.of());
        List<Edit> wordUses = uses.getOrDefault(word, List.of());
        boolean changeWord;
        if (wordUses.size() != typedUses.size()) {
            changeWord = wordUses.size() < typedUses.size();
        } else {
            changeWord = fileOrder(wordUses) != fileOrder(typedUses) ? fileOrder(wordUses) > fileOrder(typedUses)
                    : firstOffset(wordUses) > firstOffset(typedUses);
        }
        List<Edit> edits = renameOnly(state, changeWord ? wordUses : typedUses, changeWord ? t.text() : word);
        if (edits == null && changeWord) {
            edits = renameOnly(state, typedUses, word);
        }
        return edits;
    }

    private List<Edit> renameOnly(State state, List<Edit> uses, String target) {
        List<Edit> edits = new ArrayList<>();
        for (Edit use : uses) {
            String text = state.texts().get(use.file());
            if (isLocked(text, use.start(), lockedLines(typed.get(use.file()).name(), text))) {
                return null;
            }
            edits.add(new Edit(use.file(), use.start(), use.end(), target));
        }
        edits.sort(Comparator.<Edit>comparingInt(Edit::file).thenComparingInt(Edit::start).reversed());
        // one rename is one repair however often the name stands: only its first place is reported as a fix
        for (int i = 0; i < edits.size() - 1; i++) {
            Edit e = edits.get(i);
            edits.set(i, new Edit(e.file(), e.start(), e.end(), e.to(), true));
        }
        return edits;
    }

    private static int firstOffset(List<Edit> uses) {
        return uses.isEmpty() ? Integer.MAX_VALUE : uses.get(0).start();
    }

    private static int fileOrder(List<Edit> uses) {
        return uses.isEmpty() ? Integer.MAX_VALUE : uses.get(0).file();
    }

    private List<Edit> uses(List<List<Token>> tokenLists, String name) {
        List<Edit> uses = new ArrayList<>();
        for (int f = 0; f < tokenLists.size(); f++) {
            for (Token token : tokenLists.get(f)) {
                if (token.kind() == Token.ID && token.text().equals(name)) {
                    uses.add(new Edit(f, token.start(), token.end(), token.text()));
                }
            }
        }
        return uses;
    }

    

    private Slot diagnosticSlot(State state, int f, Diagnostic diagnostic, List<Token> tokens, Set<String> declaredNames, Map<String, List<Edit>> index) {
        String text = state.texts().get(f);
        Set<String> locked = lockedLines(typed.get(f).name(), text);
        int offset = offsetOf(text, diagnostic.line(), diagnostic.col());
        String message = diagnostic.message();
        String code = diagnostic.code();
        if (code.startsWith("compiler.err.expected")) {
            String first = message.startsWith("'") && message.length() > 2 ? message.substring(1, 2) : "";
            if (!Set.of(";", ")", "]").contains(first)) {
                return null;
            }
            if (first.equals(";")) {
                return insertion(state, f, offset, first, locked, text);
            }
            return bracketSlot(state, f, offset, first, locked, text, tokens);
        }
        if (code.equals("compiler.err.premature.eof")) {
            return endBrace(state, f, text, tokens);
        }
        if (code.equals("compiler.err.not.stmt")) {
            int semicolon = text.indexOf(';', offset);
            if (semicolon < 0 || text.substring(offset, semicolon).contains("\n")) {
                return null;
            }
            return insertion(state, f, semicolon, "()", locked, text);
        }
        Matcher symbol = Pattern.compile("symbol:\\s+(variable|method|class)\\s+(\\w+)").matcher(message);
        if (code.startsWith("compiler.err.cant.resolve") && symbol.find()) {
            String name = symbol.group(2);
            int line = lineStart(text, diagnostic.line());
            int lineEnd = text.indexOf('\n', line) < 0 ? text.length() : text.indexOf('\n', line);
            for (Token t : tokens) {
                if (t.start() >= line && t.end() <= lineEnd && t.kind() == Token.ID && t.text().equals(name) && isLocked(text, t.start(), locked)) {
                    return declarationSlot(state, name, declaredNames, index);
                }
            }
            symbol.reset();
        }
        if (code.equals("compiler.err.cant.resolve.location") && symbol.find() && symbol.group(1).equals("variable")) {
            String name = symbol.group(2);
            int line = lineStart(text, diagnostic.line());
            int lineEnd = text.indexOf('\n', line) < 0 ? text.length() : text.indexOf('\n', line);
            for (int i = 0; i < tokens.size(); i++) {
                Token t = tokens.get(i);
                if (t.start() >= line && t.end() <= lineEnd && t.kind() == Token.ID && t.text().equals(name) && i > 0 && tokens.get(i - 1).text().equals(".")
                        && (i + 1 >= tokens.size() || !tokens.get(i + 1).text().equals("(")) && vocabulary.members().contains(name)) {
                    return insertion(state, f, t.end(), "()", locked, text);
                }
            }
        }
        return null;
    }

    /**
     * A missing ) or ]: every place on the line before the error where it could go. Two places that both compile are
     * two different programs, so decide() makes no repair then.
     */
    private Slot bracketSlot(State state, int f, int offset, String what, Set<String> locked, String text, List<Token> tokens) {
        int line = text.lastIndexOf('\n', Math.max(0, offset - 1)) + 1;
        List<Candidate> candidates = new ArrayList<>();
        Set<Integer> seen = new HashSet<>();
        List<Integer> places = new ArrayList<>();
        places.add(offset);
        for (int i = tokens.size() - 1; i >= 0; i--) {
            Token t = tokens.get(i);
            if (t.end() >= line && t.end() < offset) {
                places.add(t.end());
            }
        }
        Set<String> results = new HashSet<>();
        for (int place : places) {
            // the same program twice (a ) put beside an existing ) or around a space) is one candidate
            String result = (text.substring(0, place) + what + text.substring(place)).replaceAll("\\s+", "");
            if (!seen.add(place) || !results.add(result) || candidates.size() >= 40) {
                continue;
            }
            Slot single = insertion(state, f, place, what, locked, text);
            if (single != null) {
                candidates.add(single.candidates().get(0));
            }
        }
        if (candidates.isEmpty()) {
            return null;
        }
        return new Slot(f, offset, offset, "", candidates, true);
    }

    private Slot insertion(State state, int f, int offset, String what, Set<String> locked, String text) {
        // the line that holds the character before the place is the line being changed
        int probe = Math.max(0, Math.min(offset, text.length()) - 1);
        if (isLocked(text, probe, locked)) {
            return null;
        }
        if (what.equals(";") || what.equals(")") || what.equals("]")) {
            if (offset < text.length() && offset > 0 && text.charAt(offset - 1) == '\n') {
                return null;
            }
        }
        Edit edit = new Edit(f, offset, offset, what);
        replaced.put(edit, "");
        return new Slot(f, offset, offset, "", List.of(new Candidate(List.of(edit), what, 0)));
    }

    private Slot endBrace(State state, int f, String text, List<Token> tokens) {
        int depth = 0;
        int open = -1;
        List<Integer> stack = new ArrayList<>();
        for (Token t : tokens) {
            if (t.kind() == Token.OTHER && t.text().equals("{")) {
                stack.add(t.start());
            } else if (t.kind() == Token.OTHER && t.text().equals("}") && !stack.isEmpty()) {
                stack.remove(stack.size() - 1);
            }
        }
        if (stack.isEmpty()) {
            return null;
        }
        open = stack.get(stack.size() - 1);
        int openLine = text.lastIndexOf('\n', open - 1) + 1;
        int openIndent = indent(text, openLine);
        int cursor = text.indexOf('\n', open);
        while (cursor >= 0 && cursor < text.length()) {
            int lineStart = cursor + 1;
            int lineEnd = text.indexOf('\n', lineStart) < 0 ? text.length() : text.indexOf('\n', lineStart);
            String line = text.substring(lineStart, lineEnd);
            if (!line.isBlank() && indent(text, lineStart) <= openIndent) {
                return null;
            }
            cursor = text.indexOf('\n', lineStart);
        }
        Edit edit = new Edit(f, text.length(), text.length(), text.endsWith("\n") ? "}" : "\n}");
        replaced.put(edit, "");
        return new Slot(f, text.length(), text.length(), "", List.of(new Candidate(List.of(edit), "}", 0)));
    }

    private static int indent(String text, int lineStart) {
        int i = lineStart;
        while (i < text.length() && (text.charAt(i) == ' ' || text.charAt(i) == '\t')) {
            i++;
        }
        return i - lineStart;
    }

    private static int lineStart(String text, int line) {
        SourceMap map = new SourceMap(text, 0);
        int offset = 0;
        int current = 1;
        while (current < line && offset < text.length()) {
            char c = text.charAt(offset);
            offset++;
            if (c == '\n' || (c == '\r' && (offset >= text.length() || text.charAt(offset) != '\n'))) {
                current++;
            }
        }
        return Math.min(offset, text.length());
    }

    /** The offset of an editor line and column (1-based) in text. */
    private static int offsetOf(String text, int line, int col) {
        return Math.min(text.length(), lineStart(text, line) + col - 1);
    }

    /** Used by tests: the words the vocabulary knows. */
    static Set<String> knownWords() {
        Set<String> all = new TreeSet<>(vocabulary().types());
        all.addAll(vocabulary().members());
        all.addAll(Arrays.asList(KEYWORDS.toArray(new String[0])));
        return all;
    }

    /** Used by tests: which of two words is the typo and the cost of typing typed for word, or -1. */
    static double costOf(String typed, String word) {
        return cost(typed, word);
    }
}
