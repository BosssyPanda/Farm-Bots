package farmbots.core;

import farmbots.api.Crop;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;

/**
 * The engine's answer, envelope v2 (blueprint "Envelope v2"; AGENTS.md \u00A75.5 RunResponse, which also
 * carries runId and objectiveId):
 *
 * <pre>
 * {"v":2,"runId","objectiveId","status","diagnostics":[...],
 *  "run":{"start":{"width","height","x","y","d","shelf","ledger"},"frames","frameCount","framesTruncated","ticks",
 *         "ops":{"compares","swaps","probes"},"tickLimit","stdout","stdoutTruncated","runtimeError":null|{"type","message","file","line"},"watchNamesDropped","call":null|{"method","args":[...],"returned":null|string,"expected":null|string},
 *         "wrongTiles":null|[{"x","y","crop"}]} | null,
 *  "verdict":null|{"passed","checks":[{"id","passed","message"}],"seed","codeHash","ops":{"compares","swaps","probes"},"cases"},
 *  "meta":{"engineHash","elapsedMs","frameBytes"}}
 * </pre>
 *
 * The JSON text is at most {@link Limits#MAX_ENVELOPE_BYTES} UTF-8 bytes, the start keyframe (M1 step 6: the
 * plot before the first action) counted: when the frames do not fit, it keeps the longest prefix of them that
 * does plus the end frame (a keyframe, see FrameRecorder), and as a last resort no frames; the start is always
 * kept, since a replay begins there. Every other part is already capped. The verdict comes from the hidden
 * harness (M1 step 4) already rendered (Verdict.toJson(): deterministic bytes, its messages capped), or
 * is null when no harness ran.
 *
 * <p>meta.elapsedMs counts from the JVM's start (the OS's process start time, which also anchors the
 * run deadline), so it includes JVM boot; it is 0 when that start is unknown (an infra_error envelope).
 */
public record Envelope(Status status, String runId, String objectiveId, List<Diagnostic> diagnostics, RunPart run, String verdict,
        String engineHash, long elapsedMs, String repair) {
    public static final int VERSION = 2;
    private static final int MAX_FRAME_BYTES_DIGITS = Integer.toString(Limits.MAX_ENVELOPE_BYTES).length();

    /**
     * What ran: the recording plus the ticks the budget counted (never the recorder's, which a torn engine
     * call can leave behind: step 3 review outcome A2), the run's limits and output. runtimeError is null
     * unless status is runtime_error. ops are this run's own counted shelf and ledger operations (U1): the
     * visible case's on an objective run (its fixed visible seed, so the same program counts the same
     * whatever the runId), the run's own on the free plot; the same encoding as the verdict's ops.
     */
    public record RunPart(FrameRecorder.Recording recording, int ticks, int tickLimit, String stdout, boolean stdoutTruncated,
            RuntimeError runtimeError, VisibleCall call, Ops ops, List<WrongTile> wrongTiles, String farm) {
        public RunPart {
            Objects.requireNonNull(ops, "ops");
            if (wrongTiles != null) {
                if (wrongTiles.isEmpty() || wrongTiles.size() > Limits.MAX_WRONG_TILES) {
                    throw new IllegalArgumentException("wrongTiles is null or holds 1 to " + Limits.MAX_WRONG_TILES + " tiles, not " + wrongTiles.size());
                }
                wrongTiles = List.copyOf(wrongTiles);
            }
        }

        /** A part with no visible call (the free plot, a strategy-body objective) and no counted operations. */
        public RunPart(FrameRecorder.Recording recording, int ticks, int tickLimit, String stdout, boolean stdoutTruncated,
                RuntimeError runtimeError) {
            this(recording, ticks, tickLimit, stdout, stdoutTruncated, runtimeError, null, Ops.ZERO, null, null);
        }

        /** This part with the visible call (null: none). */
        public RunPart withCall(VisibleCall visible) {
            return new RunPart(recording, ticks, tickLimit, stdout, stdoutTruncated, runtimeError, visible, ops, wrongTiles, farm);
        }

        /** This part with these counted operations. */
        public RunPart withOps(Ops counted) {
            return new RunPart(recording, ticks, tickLimit, stdout, stdoutTruncated, runtimeError, call, counted, wrongTiles, farm);
        }

        /** This part with the tiles that differ from the goal on the visible field (null or empty: none). */
        public RunPart withWrongTiles(List<WrongTile> tiles) {
            return new RunPart(recording, ticks, tickLimit, stdout, stdoutTruncated, runtimeError, call, ops,
                    tiles == null || tiles.isEmpty() ? null : tiles, farm);
        }

        /**
         * This part with the farm part of a farm run (RunSession.farmJson(): the field afterwards and the harvest events, one
         * JSON object, written as the run's last member "farm"); null: none, and the member is left out.
         */
        public RunPart withFarm(String farmJson) {
            return new RunPart(recording, ticks, tickLimit, stdout, stdoutTruncated, runtimeError, call, ops, wrongTiles, farmJson);
        }
    }

    /**
     * A tile of the visible field that ended other than the goal says (U-6, "a wrong run that helps"): where it is and
     * the crop the goal has there, {@code Crop.NONE} when the tile should be empty. Only the visible case ever produces
     * one, so no hidden test leaks; the engine writes it from engine-owned state, never from player code.
     */
    public record WrongTile(int x, int y, Crop expected) {
        public WrongTile {
            if (x < 0 || y < 0) {
                throw new IllegalArgumentException("a tile's column and row are not negative");
            }
            Objects.requireNonNull(expected, "expected");
        }
    }

    /** Counted operations (AGENTS.md \u00A75.3): shelf compares and swaps, ledger probes. */
    public record Ops(int compares, int swaps, int probes) {
        public static final Ops ZERO = new Ops(0, 0, 0);
    }

    /**
     * The visible case's call of a method challenge (M1 step 10): the method's name, each argument as a Java
     * source literal (an engine object as its lowercase type name), and the return value as a literal, or null
     * when the method is void or did not return; and the one right return value as a literal of the same kind, or
     * null when the objective's checks name none (2026-12-13, the results board). The harness writes the
     * literals (harness/Literals), never player code.
     */
    public record VisibleCall(String method, List<String> args, String returned, String expected) {
        public VisibleCall {
            Objects.requireNonNull(method, "method");
            args = List.copyOf(args);
        }
    }

    /**
     * An exception that ended the run: its class's simple name, its message, and the player file and editor
     * line it was thrown from (both null when no player frame is known).
     */
    public record RuntimeError(String type, String message, String file, Integer line) {
        public RuntimeError {
            if ((file == null) != (line == null)) {
                throw new IllegalArgumentException("a runtime error's file and line are both known or both null");
            }
            type = JsonOut.cut(type, Limits.MAX_MESSAGE_CHARS);
            message = JsonOut.cut(message == null ? "" : message, Limits.MAX_MESSAGE_CHARS);
        }
    }

    public Envelope {
        diagnostics = List.copyOf(diagnostics.size() > Limits.MAX_DIAGNOSTICS ? diagnostics.subList(0, Limits.MAX_DIAGNOSTICS) : diagnostics);
    }

    /** An envelope without a repair (autocorrect made none): its bytes are as they were before autocorrect. */
    public Envelope(Status status, String runId, String objectiveId, List<Diagnostic> diagnostics, RunPart run, String verdict,
            String engineHash, long elapsedMs) {
        this(status, runId, objectiveId, diagnostics, run, verdict, engineHash, elapsedMs, null);
    }

    /** This envelope with autocorrect's reply fields: JSON members without braces (Repairer.Result.json()), null for none. */
    public Envelope withRepair(String members) {
        return new Envelope(status, runId, objectiveId, diagnostics, run, verdict, engineHash, elapsedMs, members);
    }

    /** An envelope without a verdict (no harness ran). */
    public Envelope(Status status, String runId, String objectiveId, List<Diagnostic> diagnostics, RunPart run, String engineHash,
            long elapsedMs) {
        this(status, runId, objectiveId, diagnostics, run, null, engineHash, elapsedMs);
    }

    /** The envelope's JSON text as UTF-8 bytes, at most {@link Limits#MAX_ENVELOPE_BYTES}. */
    public byte[] toJson() {
        StringBuilder before = new StringBuilder(256);
        before.append("{\"v\":").append(VERSION).append(",\"runId\":");
        JsonOut.string(before, runId).append(",\"objectiveId\":");
        JsonOut.string(before, objectiveId).append(",\"status\":\"").append(status.wire()).append("\",\"diagnostics\":[");
        for (int i = 0; i < diagnostics.size(); i++) {
            before.append(i == 0 ? "" : ",").append(diagnostics.get(i).json());
        }
        before.append("],\"run\":");
        if (run == null) {
            return checked(before.append("null").append(tail(0)).toString());
        }
        before.append("{\"start\":").append(run.recording().start()).append(",\"frames\":");
        return checked(withFrames(before.toString()));
    }

    /** Picks the frames that fit and renders the whole envelope around them. */
    private String withFrames(String before) {
        List<String> frames = run.recording().frames();
        int count = frames.size();
        int[] sizes = new int[count];
        int all = 2 + Math.max(0, count - 1);
        for (int i = 0; i < count; i++) {
            sizes[i] = JsonOut.utf8Length(frames.get(i));
            all += sizes[i];
        }
        int beforeBytes = JsonOut.utf8Length(before);
        boolean recordedTruncated = run.recording().truncated();
        if (beforeBytes + all + afterBytes(recordedTruncated) <= Limits.MAX_ENVELOPE_BYTES) {
            return render(before, frames, count - 1, recordedTruncated);
        }
        int available = Limits.MAX_ENVELOPE_BYTES - beforeBytes - afterBytes(true);
        int content = 2 + sizes[count - 1];
        if (content > available) {
            return render(before, List.of(), 0, true);
        }
        int kept = 0;
        while (kept < count - 1 && content + sizes[kept] + 1 <= available) {
            content += sizes[kept] + 1;
            kept++;
        }
        return render(before, frames, kept, true);
    }

    /** Renders the first `kept` frames plus the last one (or no frames when the list is empty). */
    private String render(String before, List<String> frames, int kept, boolean framesTruncated) {
        StringBuilder array = new StringBuilder();
        array.append('[');
        if (!frames.isEmpty()) {
            for (int i = 0; i < kept; i++) {
                array.append(frames.get(i)).append(',');
            }
            array.append(frames.get(frames.size() - 1));
        }
        array.append(']');
        int frameBytes = JsonOut.utf8Length(array);
        return before + array + after(framesTruncated, frameBytes);
    }

    private String after(boolean framesTruncated, int frameBytes) {
        FrameRecorder.Recording recording = run.recording();
        StringBuilder out = new StringBuilder(256);
        out.append(",\"frameCount\":").append(recording.frameCount())
                .append(",\"framesTruncated\":").append(framesTruncated)
                .append(",\"ticks\":").append(run.ticks())
                .append(",\"ops\":{\"compares\":").append(run.ops().compares()).append(",\"swaps\":").append(run.ops().swaps())
                .append(",\"probes\":").append(run.ops().probes()).append('}')
                .append(",\"tickLimit\":").append(run.tickLimit())
                .append(",\"stdout\":");
        JsonOut.string(out, run.stdout()).append(",\"stdoutTruncated\":").append(run.stdoutTruncated()).append(",\"runtimeError\":");
        RuntimeError error = run.runtimeError();
        if (error == null) {
            out.append("null");
        } else {
            out.append("{\"type\":");
            JsonOut.string(out, error.type()).append(",\"message\":");
            JsonOut.string(out, error.message()).append(",\"file\":");
            JsonOut.string(out, error.file()).append(",\"line\":").append(error.line()).append('}');
        }
        out.append(",\"watchNamesDropped\":").append(recording.watchNamesDropped()).append(",\"call\":");
        VisibleCall call = run.call();
        if (call == null) {
            out.append("null");
        } else {
            out.append("{\"method\":");
            JsonOut.string(out, call.method()).append(",\"args\":[");
            for (int i = 0; i < call.args().size(); i++) {
                out.append(i == 0 ? "" : ",");
                JsonOut.string(out, call.args().get(i));
            }
            out.append("],\"returned\":");
            JsonOut.string(out, call.returned()).append(",\"expected\":");
            JsonOut.string(out, call.expected()).append('}');
        }
        out.append(",\"wrongTiles\":");
        List<WrongTile> wrong = run.wrongTiles();
        if (wrong == null) {
            out.append("null");
        } else {
            out.append('[');
            for (int i = 0; i < wrong.size(); i++) {
                WrongTile tile = wrong.get(i);
                out.append(i == 0 ? "" : ",").append("{\"x\":").append(tile.x()).append(",\"y\":").append(tile.y())
                        .append(",\"crop\":\"").append(tile.expected().name()).append("\"}");
            }
            out.append(']');
        }
        if (run.farm() != null) {
            out.append(",\"farm\":").append(run.farm());
        }
        out.append('}');
        return out.append(tail(frameBytes)).toString();
    }

    /** The bytes after the frames array, counting frameBytes at its widest (the cap's digit count). */
    private int afterBytes(boolean framesTruncated) {
        return JsonOut.utf8Length(after(framesTruncated, 0)) - 1 + MAX_FRAME_BYTES_DIGITS;
    }

    private String tail(int frameBytes) {
        StringBuilder out = new StringBuilder(96);
        out.append(",\"verdict\":").append(verdict == null ? "null" : verdict);
        if (repair != null) {
            out.append(',').append(repair);
        }
        out.append(",\"meta\":{\"engineHash\":");
        JsonOut.string(out, engineHash).append(",\"elapsedMs\":").append(elapsedMs).append(",\"frameBytes\":").append(frameBytes).append("}}");
        return out.toString();
    }

    private static byte[] checked(String json) {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > Limits.MAX_ENVELOPE_BYTES) {
            throw new IllegalStateException("envelope is " + bytes.length + " bytes even without frames, over the "
                    + Limits.MAX_ENVELOPE_BYTES + "-byte cap");
        }
        return bytes;
    }
}
