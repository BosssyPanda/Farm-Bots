package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Diagnostic;
import farmbots.core.EnvelopeSink;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Status;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicInteger;

/** JsonOut, OutputCap, EnvelopeSink, Status and Diagnostic. */
final class OutputTests {
    private static final String WIDE = "\uD840\uDC00";
    private static final String ELLIPSIS = "\u2026";

    private OutputTests() {
    }

    static PrintStream quiet() {
        return new PrintStream(new ByteArrayOutputStream(), true, StandardCharsets.UTF_8);
    }

    static void rethrow(Throwable failure) throws IOException {
        if (failure instanceof IOException) {
            throw (IOException) failure;
        }
        if (failure instanceof RuntimeException) {
            throw (RuntimeException) failure;
        }
        throw (Error) failure;
    }

    static void register(TestKit kit) {
        kit.test("json: escapes quotes, backslashes, control characters and lone surrogates", () -> {
            equal("\"a\\\"b\\\\c\\n\\r\\t\\b\\f\\u0001\"", JsonOut.quote("a\"b\\c\n\r\t\b\f\u0001"), "escapes");
            equal("\"" + WIDE + "\"", JsonOut.quote(WIDE), "a surrogate pair stays raw");
            equal("\"\\ud800x\\udc00\"", JsonOut.quote("\uD800x\uDC00"), "lone surrogates are escaped");
            equal("null", JsonOut.quote(null), "null");
        });

        kit.test("json: utf8Length matches String.getBytes(UTF_8)", () -> {
            for (String text : List.of("", "plain", "caf\u00E9", "\u20AC" + ELLIPSIS, WIDE + "x", "\uD800", "a\uDC00b")) {
                equal(text.getBytes(StandardCharsets.UTF_8).length, JsonOut.utf8Length(text), "bytes of " + text);
            }
        });

        kit.test("json: cut keeps short text and cuts long text to the limit in code points, ending in an ellipsis", () -> {
            equal("abc", JsonOut.cut("abc", 3), "at the limit");
            equal("ab" + ELLIPSIS, JsonOut.cut("abcd", 3), "over the limit");
            equal(WIDE + WIDE + ELLIPSIS, JsonOut.cut(WIDE.repeat(5), 3), "code points");
            equal(null, JsonOut.cut(null, 3), "null");
        });

        kit.test("json: NaN and the infinities become strings; finite doubles stay numbers", () -> {
            equal("\"NaN\"", JsonOut.number(Double.NaN), "NaN");
            equal("\"Infinity\"", JsonOut.number(Double.POSITIVE_INFINITY), "infinity");
            equal("0.5", JsonOut.number(0.5), "half");
        });

        kit.test("output cap: keeps the first bytes up to the cap, then discards and flags truncation", () -> {
            OutputCap cap = new OutputCap(10);
            PrintStream out = new PrintStream(cap, true, StandardCharsets.UTF_8);
            out.print("12345");
            check(!cap.truncated(), "not truncated yet");
            out.print("67890ABC");
            out.write('Z');
            equal("1234567890", cap.text(), "kept text");
            check(cap.truncated(), "truncated");
        });

        kit.test("output cap: drops a character the cap splits instead of emitting a broken one", () -> {
            OutputCap cap = new OutputCap(5);
            PrintStream out = new PrintStream(cap, true, StandardCharsets.UTF_8);
            out.print("abcd" + ELLIPSIS);
            equal("abcd", cap.text(), "split ellipsis dropped");
            OutputCap wide = new OutputCap(6);
            new PrintStream(wide, true, StandardCharsets.UTF_8).print("ab" + WIDE + WIDE);
            equal("ab" + WIDE, wide.text(), "split 4-byte character dropped");
        });

        kit.test("output cap: one PrintStream for System.out and System.err keeps their order", () -> {
            OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
            PrintStream both = new PrintStream(cap, true, StandardCharsets.UTF_8);
            both.println("out 1");
            both.println("err 1");
            both.println("out 2");
            equal("out 1\nerr 1\nout 2\n", cap.text(), "order");
            thrown(IllegalArgumentException.class, () -> new OutputCap(0));
        });

        kit.test("envelope sink: writes the envelope and a newline once; a later writer loses and sees the winner's exit code", () -> {
            ByteArrayOutputStream fd1 = new ByteArrayOutputStream();
            ByteArrayOutputStream stderr = new ByteArrayOutputStream();
            EnvelopeSink sink = new EnvelopeSink(fd1, new PrintStream(stderr, true, StandardCharsets.UTF_8));
            check(!sink.isClaimed(), "not claimed");
            check(sink.write("{\"a\":1}".getBytes(StandardCharsets.UTF_8), 0), "first write wins");
            check(!sink.write("{\"b\":2}".getBytes(StandardCharsets.UTF_8), 2), "second write loses");
            equal("{\"a\":1}\n", fd1.toString(StandardCharsets.UTF_8), "fd 1");
            equal(0, sink.awaitExitCode(), "exit code of the winner");
            check(!sink.writeFailed(), "write succeeded");
            equal("", stderr.toString(StandardCharsets.UTF_8), "stderr");
        });

        kit.test("envelope sink: of many concurrent writers exactly one writes", () -> {
            ByteArrayOutputStream fd1 = new ByteArrayOutputStream();
            EnvelopeSink sink = new EnvelopeSink(fd1, quiet());
            CountDownLatch start = new CountDownLatch(1);
            AtomicInteger winners = new AtomicInteger();
            List<Thread> threads = new ArrayList<>();
            for (int i = 0; i < 8; i++) {
                byte[] json = ("{\"writer\":" + i + "}").getBytes(StandardCharsets.UTF_8);
                Thread thread = new Thread(() -> {
                    try {
                        start.await();
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                        return;
                    }
                    if (sink.write(json, 0)) {
                        winners.incrementAndGet();
                    }
                });
                threads.add(thread);
                thread.start();
            }
            start.countDown();
            for (Thread thread : threads) {
                thread.join();
            }
            equal(1, winners.get(), "winners");
            equal(1, fd1.toString(StandardCharsets.UTF_8).split("\n", -1).length - 1, "lines on fd 1");
        });

        kit.test("envelope sink: a write that throws IOException, RuntimeException or Error still publishes the infra exit code and one stderr line", () -> {
            List<Throwable> failures = List.of(new IOException("broken pipe"), new IllegalStateException("stream closed"),
                    new AssertionError("disk on fire"));
            for (Throwable failure : failures) {
                ByteArrayOutputStream stderr = new ByteArrayOutputStream();
                EnvelopeSink broken = new EnvelopeSink(new OutputStream() {
                    @Override
                    public void write(int b) throws IOException {
                        rethrow(failure);
                    }
                }, new PrintStream(stderr, true, StandardCharsets.UTF_8));
                check(broken.write(new byte[] {'{', '}'}, 0), "the claim still counts");
                equal(Status.INFRA_ERROR.exitCode(), broken.awaitExitCode(), "exit code after " + failure);
                check(broken.writeFailed(), "write failed after " + failure);
                String text = stderr.toString(StandardCharsets.UTF_8);
                check(text.startsWith("farmbots: ") && text.indexOf('\n') == text.length() - 1, "one stderr line: " + text);
            }
        });

        kit.test("status: wire names and exit codes (2 only for infra_error)", () -> {
            List<String> wire = new ArrayList<>();
            for (Status status : Status.values()) {
                wire.add(status.wire());
                equal(status == Status.INFRA_ERROR ? 2 : 0, status.exitCode(), "exit code of " + status);
            }
            equal(List.of("ok", "gate_error", "compile_error", "runtime_error", "time_limit", "memory_limit", "objective_locked",
                    "infra_error"), wire, "wire names");
        });

        kit.test("diagnostic: renders editor coordinates, omits absent feature fields and cuts long messages", () -> {
            Diagnostic diagnostic = new Diagnostic("compiler.err.x", "Strategy.java", 2, 5, 2, 9, "m".repeat(5_000), null, null);
            equal(Limits.MAX_MESSAGE_CHARS, diagnostic.message().codePointCount(0, diagnostic.message().length()), "message length");
            String json = diagnostic.json();
            check(json.startsWith("{\"code\":\"compiler.err.x\",\"file\":\"Strategy.java\",\"line\":2,\"col\":5,\"endLine\":2,\"endCol\":9,\"message\":\"m"),
                    "json: " + json.substring(0, 120));
            check(!json.contains("feature"), "no feature field");
            String gated = new Diagnostic("feature-locked", "Strategy.java", 1, 1, 1, 4, "locked", "java.arraylist", "market-1").json();
            check(gated.endsWith(",\"feature\":\"java.arraylist\",\"unlockedBy\":\"market-1\"}"), "feature fields: " + gated);
            equal("{\"code\":\"infra-request\",\"file\":null,\"line\":0,\"col\":0,\"endLine\":0,\"endCol\":0,\"message\":\"bad\"}",
                    Diagnostic.engine("infra-request", "bad").json(), "engine diagnostic");
        });
    }
}
