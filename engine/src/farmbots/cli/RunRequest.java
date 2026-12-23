package farmbots.cli;

import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A validated run request, contract v2 (AGENTS.md \u00A75.5):
 * {@code {v: 2, runId, mode, objectiveId, wrapper, files: [{name, content}], save}}, every key required
 * and no other key allowed. Limits (user ruling 2026-12-06): at most {@link Limits#MAX_REQUEST_BYTES}
 * bytes of request, at most {@link Limits#MAX_FILES} files and {@link Limits#MAX_SOURCE_BYTES} UTF-8
 * bytes of source counted across all files. save is null or an object; step 2 checks only its shape.
 */
public record RunRequest(String runId, String mode, String objectiveId, Wrapper wrapper, List<SourceFile> files,
        Map<?, ?> save) {
    public static final int CONTRACT_VERSION = 2;

    private static final List<String> KEYS = List.of("v", "runId", "mode", "objectiveId", "wrapper", "files", "save");
    private static final List<String> FILE_KEYS = List.of("name", "content");
    private static final Set<String> MODES = Set.of("run", "debug", "drill", "farm");
    private static final Pattern RUN_ID = Pattern.compile(Limits.RUN_ID_PATTERN);
    private static final Pattern OBJECTIVE_ID = Pattern.compile(Limits.OBJECTIVE_ID_PATTERN);
    private static final Pattern STEP_RUN_ID = Pattern.compile(Limits.STEP_RUN_ID_PATTERN);
    private static final String DRILL_MODE = "drill";
    private static final String FARM_MODE = "farm";
    private static final Pattern FILE_NAME = Pattern.compile(Limits.FILE_NAME_PATTERN);
    private static final int MAX_ECHO_CHARS = 40;

    public RunRequest {
        files = List.copyOf(files);
    }

    /** Reads and validates the request file at path; expectedMode is the engine's subcommand. */
    public static RunRequest read(String path, String expectedMode) throws RequestException {
        Path file;
        try {
            file = Path.of(path);
        } catch (InvalidPathException e) {
            throw new RequestException("the request path is not a valid path");
        }
        if (!Files.isRegularFile(file)) {
            throw new RequestException("the request file does not exist or is not a regular file");
        }
        byte[] bytes;
        try (InputStream in = Files.newInputStream(file)) {
            bytes = in.readNBytes(Limits.MAX_REQUEST_BYTES + 1);
        } catch (IOException e) {
            throw new RequestException("the request file could not be read: " + e.getMessage());
        }
        return parse(bytes, expectedMode);
    }

    /** Validates the request bytes: strict UTF-8 without a byte order mark, strict JSON, contract v2. */
    public static RunRequest parse(byte[] bytes, String expectedMode) throws RequestException {
        if (bytes.length > Limits.MAX_REQUEST_BYTES) {
            throw new RequestException("the request is over the " + Limits.MAX_REQUEST_BYTES + "-byte limit");
        }
        Map<?, ?> fields = object(json(decode(bytes)), "the request");
        keys(fields, KEYS, "the request");
        if (!Long.valueOf(CONTRACT_VERSION).equals(fields.get("v"))) {
            throw new RequestException("v must be the integer " + CONTRACT_VERSION);
        }
        String runId = matching(fields, "runId", RUN_ID);
        String mode = string(fields, "mode");
        if (!MODES.contains(mode)) {
            throw new RequestException("mode must be \"run\", \"debug\", \"drill\" or \"farm\", not " + echo(mode));
        }
        if (!mode.equals(expectedMode)) {
            throw new RequestException("a " + mode + " request cannot run in " + expectedMode + " mode");
        }
        String objectiveId = string(fields, "objectiveId");
        if (mode.equals(FARM_MODE)) {
            // A farm run is the player's own farm (farm mode): one fixed id, never an objective's.
            if (!objectiveId.equals(FarmCommand.FARM_ID)) {
                throw new RequestException("a farm request's objectiveId must be \"" + FarmCommand.FARM_ID + "\"");
            }
        } else if (mode.equals(DRILL_MODE)) {
            // A drill is a lesson step's run (backend item U2): its id is a step id, never an objective's.
            if (objectiveId.length() > Limits.MAX_STEP_RUN_ID_CHARS || !STEP_RUN_ID.matcher(objectiveId).matches()) {
                throw new RequestException("a drill's objectiveId must be a step id matching " + Limits.STEP_RUN_ID_PATTERN + " and have at most "
                        + Limits.MAX_STEP_RUN_ID_CHARS + " characters");
            }
        } else if (objectiveId.length() > Limits.MAX_OBJECTIVE_ID_CHARS || !OBJECTIVE_ID.matcher(objectiveId).matches()) {
            throw new RequestException("objectiveId must match " + Limits.OBJECTIVE_ID_PATTERN + " and have at most "
                    + Limits.MAX_OBJECTIVE_ID_CHARS + " characters");
        }
        String wrapperName = string(fields, "wrapper");
        Wrapper wrapper = Wrapper.fromWire(wrapperName)
                .orElseThrow(() -> new RequestException("wrapper must be \"strategy-body\" or \"none\", not " + echo(wrapperName)));
        List<SourceFile> files = files(fields.get("files"), wrapper);
        Object save = fields.get("save");
        if (save != null && !(save instanceof Map)) {
            throw new RequestException("save must be an object or null");
        }
        if (mode.equals(DRILL_MODE) && save != null) {
            throw new RequestException("a drill request carries save: null (a step run never reads the save)");
        }
        if (mode.equals("debug") && objectiveId.equals(FarmCommand.FARM_ID) && save == null) {
            throw new RequestException("a debug request on the farm carries save: the farm and the unlocks of the run it looks back at");
        }
        if (mode.equals(FARM_MODE) && save == null) {
            throw new RequestException("a farm request carries save: the farm and the unlocks");
        }
        return new RunRequest(runId, mode, objectiveId, wrapper, files, (Map<?, ?>) save);
    }

    private static String decode(byte[] bytes) throws RequestException {
        if (bytes.length >= 3 && (bytes[0] & 0xFF) == 0xEF && (bytes[1] & 0xFF) == 0xBB && (bytes[2] & 0xFF) == 0xBF) {
            throw new RequestException("the request starts with a byte order mark");
        }
        try {
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(bytes))
                    .toString();
        } catch (CharacterCodingException e) {
            throw new RequestException("the request is not valid UTF-8");
        }
    }

    private static Object json(String text) throws RequestException {
        try {
            return MiniJson.parse(text);
        } catch (MiniJson.ParseException e) {
            throw new RequestException("the request is not valid JSON: " + e.getMessage());
        }
    }

    private static List<SourceFile> files(Object value, Wrapper wrapper) throws RequestException {
        if (!(value instanceof List)) {
            throw new RequestException("files must be an array");
        }
        List<?> entries = (List<?>) value;
        if (entries.isEmpty() || entries.size() > Limits.MAX_FILES) {
            throw new RequestException("files must hold 1 to " + Limits.MAX_FILES + " files, not " + entries.size());
        }
        Set<String> names = new HashSet<>();
        List<SourceFile> files = new ArrayList<>();
        long sourceBytes = 0;
        for (int i = 0; i < entries.size(); i++) {
            String where = "files[" + i + "]";
            Map<?, ?> entry = object(entries.get(i), where);
            keys(entry, FILE_KEYS, where);
            String name = matching(entry, "name", FILE_NAME);
            if (!names.add(name)) {
                throw new RequestException("two files are named " + name);
            }
            String content = string(entry, "content");
            sourceBytes += JsonOut.utf8Length(content);
            files.add(new SourceFile(name, content));
        }
        if (sourceBytes > Limits.MAX_SOURCE_BYTES) {
            throw new RequestException("the files hold " + sourceBytes + " bytes of source in total, over the "
                    + Limits.MAX_SOURCE_BYTES + "-byte limit");
        }
        if (wrapper == Wrapper.STRATEGY_BODY && (files.size() != 1 || !files.get(0).name().equals(Wrapper.STRATEGY_FILE))) {
            throw new RequestException("a strategy-body request carries exactly one file, " + Wrapper.STRATEGY_FILE);
        }
        return files;
    }

    private static Map<?, ?> object(Object value, String what) throws RequestException {
        if (!(value instanceof Map)) {
            throw new RequestException(what + " must be a JSON object");
        }
        return (Map<?, ?>) value;
    }

    /** Every allowed key must be present (null values included) and no other key may appear. */
    private static void keys(Map<?, ?> fields, List<String> allowed, String what) throws RequestException {
        for (Object key : fields.keySet()) {
            if (!allowed.contains(key)) {
                throw new RequestException("unknown key " + echo((String) key) + " in " + what);
            }
        }
        for (String key : allowed) {
            if (!fields.containsKey(key)) {
                throw new RequestException("missing key \"" + key + "\" in " + what);
            }
        }
    }

    private static String string(Map<?, ?> fields, String key) throws RequestException {
        Object value = fields.get(key);
        if (!(value instanceof String)) {
            throw new RequestException(key + " must be a string");
        }
        return (String) value;
    }

    private static String matching(Map<?, ?> fields, String key, Pattern pattern) throws RequestException {
        String value = string(fields, key);
        if (!pattern.matcher(value).matches()) {
            throw new RequestException(key + " must match " + pattern.pattern() + ", not " + echo(value));
        }
        return value;
    }

    /** A request value quoted for an error message, cut short. */
    private static String echo(String value) {
        return JsonOut.quote(JsonOut.cut(value, MAX_ECHO_CHARS));
    }
}
