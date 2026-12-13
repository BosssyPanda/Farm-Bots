package farmbots.harness;

import farmbots.core.Limits;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.Objects;

/**
 * The verdict's identifiers (M1 step 4): codeHash names exactly the code that was graded, and seedFor
 * turns a run id into the run's seed. Both are SHA-256 over length-prefixed UTF-8 text, so no two inputs
 * share their encoding.
 */
public final class Hashes {
    private static final String CODE_DOMAIN = "farmbots-code-v1";
    private static final String SEED_DOMAIN = "farmbots-seed-v1";
    private static final int CODE_HASH_HEX_CHARS = 16;
    private static final int SEED_BYTES = 8;
    private static final String HEX = "0123456789abcdef";

    private Hashes() {
    }

    /** The first 16 hex characters of SHA-256 over the wrapper and every file's name and content, in request order. */
    public static String codeHash(Wrapper wrapper, List<SourceFile> files) {
        Objects.requireNonNull(wrapper, "wrapper");
        MessageDigest digest = sha256();
        field(digest, CODE_DOMAIN);
        field(digest, wrapper.wire());
        for (SourceFile file : files) {
            field(digest, file.name());
            field(digest, file.content());
        }
        byte[] hash = digest.digest();
        StringBuilder hex = new StringBuilder(CODE_HASH_HEX_CHARS);
        for (int i = 0; hex.length() < CODE_HASH_HEX_CHARS; i++) {
            hex.append(HEX.charAt((hash[i] >> 4) & 0xF)).append(HEX.charAt(hash[i] & 0xF));
        }
        return hex.toString();
    }

    /**
     * The run's seed: the first 8 bytes of SHA-256 over the run id, kept to Limits.MAX_SEED. The run API
     * chooses run ids, so the player cannot choose the cases.
     */
    public static long seedFor(String runId) {
        MessageDigest digest = sha256();
        field(digest, SEED_DOMAIN);
        field(digest, Objects.requireNonNull(runId, "runId"));
        byte[] hash = digest.digest();
        long seed = 0;
        for (int i = 0; i < SEED_BYTES; i++) {
            seed = (seed << 8) | (hash[i] & 0xFF);
        }
        return seed & Limits.MAX_SEED;
    }

    /** One length-prefixed field: the UTF-8 byte count, a colon, the bytes. */
    private static void field(MessageDigest digest, String text) {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        digest.update(Integer.toString(bytes.length).getBytes(StandardCharsets.US_ASCII));
        digest.update((byte) ':');
        digest.update(bytes);
    }

    private static MessageDigest sha256() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("this JVM has no SHA-256", e);
        }
    }
}
