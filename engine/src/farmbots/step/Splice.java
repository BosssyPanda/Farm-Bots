package farmbots.step;

import farmbots.core.Diagnostic;
import farmbots.verify.SourceFile;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * What the player may change in a lesson step (docs/design/u2-step-runs.md section 3.3), checked on the text before
 * javac sees it. The scaffold's edit region is {@code prefix + edit + suffix}: the submitted file must start with the
 * prefix and end with the suffix, every other file must equal the scaffold, and what lies between is the player's
 * edit. A Tweak's edit is one Java token; a Write's edit holds at most the step's cap of code lines (blank and
 * comment-only lines and a lone { or } do not count); a Fix has no region and no check beyond its file names. A refusal is a
 * gate_error with a code of its own, placed in the player's own line numbers.
 */
public final class Splice {
    public static final String LOCKED_PART = "step-locked-part";
    public static final String ONE_TOKEN = "step-one-token";
    public static final String TOO_LONG = "step-too-long";

    /**
     * One single token a Tweak may hold: a name, a number (a minus, spaces allowed, may stand before it) or one sign, which is any
     * one run of sign characters such as =>, = or | (javac then says what it makes of it). Mirrors scripts/content/steps.mjs isSingleToken.
     */
    private static final Pattern SINGLE_TOKEN = Pattern.compile("(-\\s*)?\\d+(\\.\\d+)?[LlDd]?|[A-Za-z_$][\\w$]*|[+\\-*/%<>!=|&^~]+");

    private Splice() {
    }

    /** Whether the player's files have the scaffold's names, in order: otherwise the request is not this step's. */
    public static boolean sameFiles(StepDef step, List<SourceFile> files) {
        if (files.size() != step.scaffold().size()) {
            return false;
        }
        for (int i = 0; i < files.size(); i++) {
            if (!files.get(i).name().equals(step.scaffold().get(i).name())) {
                return false;
            }
        }
        return true;
    }

    /** Whether text, trimmed, is exactly one token. A run of signs that starts a comment is more than a sign. */
    public static boolean isSingleToken(String text) {
        String token = text.trim();
        return SINGLE_TOKEN.matcher(token).matches() && !token.contains("//") && !token.contains("/*");
    }

    /** Whether a source line holds no code: blank or comment-only. */
    static boolean isCommentOrBlank(String line) {
        String text = line.trim();
        return text.isEmpty() || text.startsWith("//") || text.startsWith("/*") || text.startsWith("*");
    }

    private static boolean onlyBraces(String line) {
        return line.chars().allMatch(sign -> sign == '{' || sign == '}' || Character.isWhitespace(sign));
    }

    /** The number of lines of text that hold code; a line of its own for a { or } is a matter of style and does not count. */
    public static int codeLines(String text) {
        int count = 0;
        for (String line : text.split("\n", -1)) {
            if (!isCommentOrBlank(line) && !onlyBraces(line)) {
                count++;
            }
        }
        return count;
    }

    /** The first reason the player's files are not the scaffold with one allowed edit, or empty. The files have the scaffold's names. */
    public static Optional<Diagnostic> check(StepDef step, List<SourceFile> files) {
        StepDef.Region region = step.region();
        if (region == null) {
            return Optional.empty();
        }
        for (int i = 0; i < files.size(); i++) {
            String name = files.get(i).name();
            String text = normalize(files.get(i).content());
            String given = normalize(step.scaffold().get(i).content());
            if (!name.equals(region.file())) {
                if (!text.equals(given)) {
                    return Optional.of(locked(name, firstDifferentLine(text, given)));
                }
                continue;
            }
            String prefix = region.prefix();
            String suffix = region.suffix();
            if (!text.startsWith(prefix)) {
                return Optional.of(locked(name, firstDifferentLine(text, given)));
            }
            if (text.length() < prefix.length() + suffix.length() || !text.endsWith(suffix)) {
                return Optional.of(locked(name, lineOfEndMismatch(text, suffix)));
            }
            String edit = text.substring(prefix.length(), text.length() - suffix.length());
            int firstLine = 1 + count(prefix, '\n');
            int column = 1 + prefix.length() - (prefix.lastIndexOf('\n') + 1);
            if (StepDef.Region.TOKEN.equals(region.kind())) {
                if (!isSingleToken(edit)) {
                    return Optional.of(new Diagnostic(ONE_TOKEN, name, firstLine, column, firstLine, column + Math.max(edit.length(), 1),
                            "Change just the highlighted part: one name, number or sign, nothing more.", null, null));
                }
            } else {
                if (!edit.isEmpty() && !suffix.isEmpty() && !edit.endsWith("\n")) {
                    return Optional.of(locked(name, firstLine + count(edit, '\n')));
                }
                if (codeLines(edit) > step.maxLines()) {
                    return Optional.of(new Diagnostic(TOO_LONG, name, firstLine, 1, firstLine + Math.max(count(edit, '\n') - 1, 0), 1,
                            "That is more than " + step.maxLines() + " " + (step.maxLines() == 1 ? "line" : "lines")
                                    + ". One short block is enough here.", null, null));
                }
            }
        }
        return Optional.empty();
    }

    private static Diagnostic locked(String file, int line) {
        return new Diagnostic(LOCKED_PART, file, line, 1, line, 1, "Only the marked part is yours to change. Line " + line + " was changed.", null,
                null);
    }

    private static String normalize(String text) {
        return text.replace("\r\n", "\n");
    }

    private static int count(String text, char c) {
        int n = 0;
        for (int i = 0; i < text.length(); i++) {
            if (text.charAt(i) == c) {
                n++;
            }
        }
        return n;
    }

    /** The 1-based line, in text, of the first character that differs from reference (the text's last line when text ends early). */
    private static int firstDifferentLine(String text, String reference) {
        int limit = Math.min(text.length(), reference.length());
        int at = 0;
        while (at < limit && text.charAt(at) == reference.charAt(at)) {
            at++;
        }
        return 1 + count(text.substring(0, Math.min(at, text.length())), '\n');
    }

    /** The 1-based line, in text, where text stops ending as suffix does (counting from the end). */
    private static int lineOfEndMismatch(String text, String suffix) {
        int matched = 0;
        while (matched < text.length() && matched < suffix.length() && text.charAt(text.length() - 1 - matched) == suffix.charAt(suffix.length() - 1 - matched)) {
            matched++;
        }
        int at = Math.max(text.length() - matched - 1, 0);
        return 1 + count(text.substring(0, at), '\n');
    }
}
