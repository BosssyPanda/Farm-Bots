package farmbots.cli;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/**
 * Engine entry point: {@code java -m farmbots/farmbots.cli.Main <mode>} (AGENTS.md §5.2).
 * M1 step 1 implements {@code --version}; the run, drill and debug modes arrive in steps 2, 4 and 11.
 * Infrastructure errors print one line to stderr and exit 2.
 */
public final class Main {
    private static final String HASH_RESOURCE = "engine-hash.txt";
    private static final int ENGINE_HASH_LENGTH = 16;
    private static final int EXIT_INFRA = 2;

    private Main() {
    }

    public static void main(String[] args) {
        if (args.length == 1 && "--version".equals(args[0])) {
            String engineHash;
            try {
                engineHash = engineHashFull().substring(0, ENGINE_HASH_LENGTH);
            } catch (IOException e) {
                fail(e.getMessage());
                return;
            }
            System.out.println("{\"engine\":\"farmbots\",\"engineHash\":\"" + engineHash
                    + "\",\"java\":\"" + System.getProperty("java.version") + "\"}");
            return;
        }
        fail("unsupported arguments; only --version exists before M1 step 2");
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
