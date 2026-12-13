package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.cli.RequestException;
import farmbots.cli.RunRequest;
import farmbots.core.Limits;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/** RunRequest: contract v2 validation (AGENTS.md \u00A75.5; ruling 2026-12-06) and a fuzz of malformed requests. */
final class RunRequestTests {
    static final String VALID = "{\"v\":2,\"runId\":\"run-test-1\",\"mode\":\"run\",\"objectiveId\":\"free-plot\",\"wrapper\":\"strategy-body\","
            + "\"files\":[{\"name\":\"Strategy.java\",\"content\":\"drone.moveEast();\\n\"}],\"save\":null}";

    private RunRequestTests() {
    }

    static byte[] utf8(String text) {
        return text.getBytes(StandardCharsets.UTF_8);
    }

    static String files(String wrapper, String filesJson) {
        return VALID.replace("\"strategy-body\"", "\"" + wrapper + "\"").replace(
                "[{\"name\":\"Strategy.java\",\"content\":\"drone.moveEast();\\n\"}]", filesJson);
    }

    static String file(String name, String content) {
        return "{\"name\":\"" + name + "\",\"content\":\"" + content + "\"}";
    }

    /** Malformed requests; each must be rejected with a RequestException (the engine turns it into infra_error). */
    static List<byte[]> malformed() {
        List<byte[]> cases = new ArrayList<>();
        for (String text : List.of("", " \n\t ", "hello", "{\"v\":2,", "[]", "\"run\"", VALID + "x", VALID + VALID)) {
            cases.add(utf8(text));
        }
        cases.add(new byte[] {'{', '"', (byte) 0xC3, '(', '"', ':', '1', '}'});
        ByteArrayOutputStream bom = new ByteArrayOutputStream();
        bom.write(0xEF);
        bom.write(0xBB);
        bom.write(0xBF);
        bom.writeBytes(utf8(VALID));
        cases.add(bom.toByteArray());
        String nested = "[".repeat(1_000) + "]".repeat(1_000);
        String stringValue = "\"" + "x".repeat(10) + "\"";
        List<String> thirteen = new ArrayList<>();
        for (int i = 0; i < Limits.MAX_FILES + 1; i++) {
            thirteen.add(file("F" + i + ".java", ""));
        }
        List<String> texts = List.of(
                VALID.replace("\"v\":2", "\"v\":2,\"v\":2"),
                VALID.replace("\"v\":2", "\"v\":2,\"extra\":1"),
                VALID.replace(",\"save\":null", ""),
                VALID.replace("\"v\":2", "\"v\":1"),
                VALID.replace("\"v\":2", "\"v\":\"2\""),
                VALID.replace("\"v\":2", "\"v\":2.0"),
                VALID.replace("\"mode\":\"run\"", "\"mode\":\"debug\""),
                VALID.replace("\"mode\":\"run\"", "\"mode\":\"sprint\""),
                VALID.replace("\"strategy-body\"", "\"full\""),
                files("strategy-body", "[]"),
                files("none", "[" + String.join(",", thirteen) + "]"),
                files("strategy-body", "[" + file("strategy.java", "") + "]"),
                files("none", "[" + file("../Strategy.java", "") + "]"),
                files("none", "[" + file("Strategy.txt", "") + "]"),
                files("strategy-body", "[" + file("Strategy.java", "") + "," + file("Helper.java", "") + "]"),
                files("strategy-body", "[" + file("Main.java", "") + "]"),
                files("none", "[" + file("A.java", "") + "," + file("A.java", "") + "]"),
                files("strategy-body", "[{\"name\":\"Strategy.java\",\"content\":42}]"),
                files("strategy-body", "[{\"name\":\"Strategy.java\",\"content\":\"\",\"path\":\"x\"}]"),
                files("strategy-body", "[\"Strategy.java\"]"),
                files("none", "[" + file("A.java", "a".repeat(20_480)) + "," + file("B.java", "b".repeat(20_481)) + "]"),
                VALID.replace("\"runId\":\"run-test-1\"", "\"runId\":\"run test\""),
                VALID.replace("\"runId\":\"run-test-1\"", "\"runId\":\"" + "r".repeat(65) + "\""),
                VALID.replace("\"objectiveId\":\"free-plot\"", "\"objectiveId\":\"Free-Plot\""),
                VALID.replace("\"objectiveId\":\"free-plot\"", "\"objectiveId\":\"" + "o".repeat(65) + "\""),
                VALID.replace("\"save\":null", "\"save\":42"),
                VALID.replace("\"save\":null", "\"save\":{\"deep\":" + nested + "}"),
                VALID.replace("\"files\":", "\"files\":" + stringValue + ",\"unused\":"),
                VALID.replace("drone.moveEast();\\n", "drone.moveEast();\n"),
                VALID.replace("drone.moveEast();\\n", "drone.moveEast();\\x"),
                VALID.replace("\"v\":2", "\"v\":02"),
                VALID.replace("\"save\":null", "\"save\":NaN"),
                VALID.replace("\"save\":null", "\"save\":{\"pad\":\"" + "p".repeat(Limits.MAX_REQUEST_BYTES) + "\"}"));
        for (String text : texts) {
            cases.add(utf8(text));
        }
        return cases;
    }

    static void register(TestKit kit) {
        kit.test("request: a drill's objectiveId is a step id and its save is null; run and debug keep the objective id pattern", () -> {
            String drill = VALID.replace("\"mode\":\"run\"", "\"mode\":\"drill\"");
            RunRequest ok = RunRequest.parse(utf8(drill.replace("free-plot", "B2.3.1/tweak")), "drill");
            equal("B2.3.1/tweak", ok.objectiveId(), "a step id");
            equal("B2.3.4/write-2", RunRequest.parse(utf8(drill.replace("free-plot", "B2.3.4/write-2")), "drill").objectiveId(), "a suffixed step id");
            for (String id : List.of("free-plot", "fixture-shelf-sort", "B2.3.1", "B2.3.1/Tweak", "B2.3.1/tweak/x", "/tweak", "B2.3.1/", "B 2/tweak")) {
                thrown(RequestException.class, () -> RunRequest.parse(utf8(drill.replace("free-plot", id)), "drill"));
            }
            thrown(RequestException.class, () -> RunRequest.parse(utf8(drill.replace("free-plot", "B2.3.1/" + "a".repeat(129))), "drill"));
            thrown(RequestException.class, () -> RunRequest.parse(utf8(drill.replace("free-plot", "B2.3.1/tweak").replace("\"save\":null", "\"save\":{}")), "drill"));
            thrown(RequestException.class, () -> RunRequest.parse(utf8(VALID.replace("free-plot", "B2.3.1/tweak")), "run"));
            thrown(RequestException.class, () -> RunRequest.parse(utf8(drill.replace("free-plot", "B2.3.1/tweak")), "run"));
            equal("free-plot", RunRequest.parse(utf8(VALID.replace("\"save\":null", "\"save\":{}")), "run").objectiveId(), "a run may carry a save");
        });

        kit.test("request: a valid strategy-body request parses", () -> {
            RunRequest request = RunRequest.parse(utf8(VALID), "run");
            equal("run-test-1", request.runId(), "runId");
            equal("run", request.mode(), "mode");
            equal("free-plot", request.objectiveId(), "objectiveId");
            equal(Wrapper.STRATEGY_BODY, request.wrapper(), "wrapper");
            equal(List.of(new SourceFile("Strategy.java", "drone.moveEast();\n")), request.files(), "files");
        });

        kit.test("request: 12 files holding exactly 40 KB of UTF-8 in total are accepted", () -> {
            List<String> entries = new ArrayList<>();
            int perFile = Limits.MAX_SOURCE_BYTES / Limits.MAX_FILES;
            int remainder = Limits.MAX_SOURCE_BYTES - perFile * (Limits.MAX_FILES - 1);
            for (int i = 0; i < Limits.MAX_FILES; i++) {
                int bytes = i == Limits.MAX_FILES - 1 ? remainder : perFile;
                entries.add(file("F" + i + ".java", "\u00E9".repeat(bytes / 2) + "x".repeat(bytes % 2)));
            }
            RunRequest request = RunRequest.parse(utf8(files("none", "[" + String.join(",", entries) + "]")), "run");
            equal(Limits.MAX_FILES, request.files().size(), "files");
            equal(Wrapper.NONE, request.wrapper(), "wrapper");
        });

        kit.test("request: at least 20 malformed requests are each rejected with a RequestException", () -> {
            List<byte[]> cases = malformed();
            check(cases.size() >= 20, "cases: " + cases.size());
            for (int i = 0; i < cases.size(); i++) {
                byte[] bytes = cases.get(i);
                RequestException error = thrown(RequestException.class, () -> RunRequest.parse(bytes, "run"));
                check(!error.getMessage().isEmpty(), "case " + i + " has a message");
            }
        });

        kit.test("request: the 256 KB request cap and the 40 KB source cap name their limits", () -> {
            byte[] big = new byte[Limits.MAX_REQUEST_BYTES + 1];
            check(thrown(RequestException.class, () -> RunRequest.parse(big, "run")).getMessage().contains("262144"), "request cap");
            String overSource = files("none", "[" + file("A.java", "a".repeat(Limits.MAX_SOURCE_BYTES + 1)) + "]");
            check(thrown(RequestException.class, () -> RunRequest.parse(utf8(overSource), "run")).getMessage().contains("40960"),
                    "source cap");
        });

        kit.test("request: a 250,000-digit number is refused as a request error", () -> {
            String digits = VALID.replace("\"save\":null", "\"save\":{\"n\":" + "7".repeat(250_000) + "}");
            RequestException error = thrown(RequestException.class, () -> RunRequest.parse(utf8(digits), "run"));
            check(error.getMessage().contains("longer than " + Limits.MAX_NUMBER_CHARS + " characters"), "message: " + error.getMessage());
        });

        kit.test("request: read() refuses a missing file and a folder", () -> {
            Path dir = Files.createTempDirectory("farmbots-request-");
            try {
                thrown(RequestException.class, () -> RunRequest.read(dir.resolve("missing.json").toString(), "run"));
                thrown(RequestException.class, () -> RunRequest.read(dir.toString(), "run"));
                thrown(RequestException.class, () -> RunRequest.read("bad\0path", "run"));
                Path file = dir.resolve("req.json");
                Files.write(file, utf8(VALID));
                equal("free-plot", RunRequest.read(file.toString(), "run").objectiveId(), "read a valid file");
            } finally {
                Files.deleteIfExists(dir.resolve("req.json"));
                Files.deleteIfExists(dir);
            }
        });

        kit.test("wrapper: wire names", () -> {
            equal("strategy-body", Wrapper.STRATEGY_BODY.wire(), "strategy-body");
            equal(Wrapper.NONE, Wrapper.fromWire("none").orElseThrow(), "none");
            check(Wrapper.fromWire("full").isEmpty(), "unknown wrapper");
        });
    }
}
