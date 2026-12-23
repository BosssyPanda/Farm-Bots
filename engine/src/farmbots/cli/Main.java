package farmbots.cli;

import farmbots.content.Content;
import farmbots.content.StepIndex;
import farmbots.core.Clock;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;

/**
 * Engine entry point: {@code java -m farmbots/farmbots.cli.Main <mode>} (AGENTS.md \u00A75.2).
 * {@code --version} prints the engine identity: engineHash, and contentHash, the first 16 hex characters
 * of the SHA-256 of the lib/content/catalog.generated.json that content:gen wrote with this jar's
 * ContentIndex; {@code run <request.json>} runs a request and writes one envelope to fd 1 (RunCommand: a
 * registered objective's visible field and hidden-case verdict through its Gate, M1 step 6, else the free plot
 * through the Gate of the request's objective); {@code drill <request.json>} runs a drill's hidden cases
 * and writes one envelope with the verdict (DrillCommand, with the generated content registry). The debug
 * mode arrives in step 11. Unknown arguments print one line to stderr and exit 2.
 */
public final class Main {
    private static final String HASH_RESOURCE = "engine-hash.txt";
    static final int ENGINE_HASH_LENGTH = 16;
    private static final int EXIT_INFRA = 2;

    private Main() {
    }

    public static void main(String[] args) {
        if (args.length == 2 && (RunCommand.MODE.equals(args[0]) || RunCommand.DEBUG_MODE.equals(args[0]) || DrillCommand.MODE.equals(args[0]) || FarmCommand.MODE.equals(args[0]))) {
            PrintStream stderr = new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8);
            EnvelopeSink sink = new EnvelopeSink(new FileOutputStream(FileDescriptor.out), stderr);
            boolean farmDebug = RunCommand.DEBUG_MODE.equals(args[0]) && isFarmDebug(args[1]);
            EngineCommand command = farmDebug
                    ? new FarmCommand(RunCommand.DEBUG_MODE, Clock.SYSTEM, JvmStart.RUNTIME, sink, stderr, Halter.RUNTIME, Limits.RUN_DEADLINE_MILLIS,
                            Limits.WATCHDOG_GRACE_MILLIS, Content.features(), farmbots.content.ContentIndex.farmChallenges())
                    : RunCommand.MODE.equals(args[0]) || RunCommand.DEBUG_MODE.equals(args[0])
                    ? new RunCommand(args[0], Clock.SYSTEM, JvmStart.RUNTIME, sink, stderr, Halter.RUNTIME, Limits.RUN_DEADLINE_MILLIS,
                            Limits.WATCHDOG_GRACE_MILLIS, Content::runGate, Content.registry(), Content.features())
                    : FarmCommand.MODE.equals(args[0])
                    ? new FarmCommand(Clock.SYSTEM, JvmStart.RUNTIME, sink, stderr, Halter.RUNTIME, Limits.RUN_DEADLINE_MILLIS,
                            Limits.WATCHDOG_GRACE_MILLIS, Content.features(), farmbots.content.ContentIndex.farmChallenges())
                    : new DrillCommand(Clock.SYSTEM, JvmStart.RUNTIME, sink, stderr, Halter.RUNTIME, Limits.DRILL_DEADLINE_MILLIS,
                            Limits.WATCHDOG_GRACE_MILLIS, StepIndex::json, Content.features());
            // halt, not exit: player shutdown hooks and threads must not delay or change the exit.
            Halter.RUNTIME.halt(command.execute(args[1]));
            return;
        }
        if (args.length == 1 && "--version".equals(args[0])) {
            String engineHash;
            try {
                engineHash = engineHashFull().substring(0, ENGINE_HASH_LENGTH);
            } catch (IOException e) {
                fail(e.getMessage());
                return;
            }
            System.out.println("{\"engine\":\"farmbots\",\"engineHash\":\"" + engineHash + "\",\"contentHash\":\""
                    + Content.catalogHash().substring(0, ENGINE_HASH_LENGTH) + "\",\"java\":\"" + System.getProperty("java.version") + "\"}");
            return;
        }
        fail("unsupported arguments; use --version, run <request.json>, drill <request.json> or farm <request.json>");
    }

    /** Whether a debug request is a look back at a farm run (objectiveId "farm"); an unreadable request is not: RunCommand reports it. */
    private static boolean isFarmDebug(String path) {
        try {
            return FarmCommand.FARM_ID.equals(RunRequest.read(path, RunCommand.DEBUG_MODE).objectiveId());
        } catch (RequestException e) {
            return false;
        }
    }

    /** Prints one line to stderr and exits with the infrastructure code. */
    private static void fail(String message) {
        System.err.println("farmbots: " + message);
        System.exit(EXIT_INFRA);
    }

    /** The full engineHash (64 hex characters) that scripts/engine-build.mjs embeds in the jar. */
    static String engineHashFull() throws IOException {
        try (InputStream in = Main.class.getResourceAsStream(HASH_RESOURCE)) {
            if (in == null) {
                throw new IOException("engine-hash.txt is missing; build the engine with npm run engine:build");
            }
            String hash = new String(in.readAllBytes(), StandardCharsets.UTF_8).trim();
            if (!hash.matches("[0-9a-f]{64}")) {
                throw new IOException("engine-hash.txt does not hold a 64-character hex SHA-256");
            }
            return hash;
        }
    }
}
