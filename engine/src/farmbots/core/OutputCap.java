package farmbots.core;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

/**
 * Captures what player code prints (blueprint A4). Before player code runs, System.out and System.err
 * both point at one PrintStream over one OutputCap, so player text never reaches fd 1 and the two
 * streams keep their order. It keeps the first maxBytes bytes and discards the rest, setting
 * {@link #truncated()}. Thread-safe on a private lock, which player code cannot hold.
 *
 * <p>Tear safety (step 3 review outcome A2): player code reaches the writes through System.out and
 * System.err. The cap is a fixed buffer, the room left is checked before anything is copied, and the
 * new size is published by one store after the copy, so an overflow anywhere cannot push the output past
 * the cap. write(byte[], int, int) calls System.arraycopy, so a StackOverflowError can strike inside it:
 * the handler records it with one field store and no method call, then rethrows it, and the run ends as
 * runtime_error. write(int) makes no call and needs no handler. A tear inside the JDK's PrintStream,
 * before it reaches this class, is not seen here; it can only garble the player's own output.
 */
public final class OutputCap extends OutputStream {
    private static final int CONTINUATION_MASK = 0xC0;
    private static final int CONTINUATION_BITS = 0x80;
    private static final int MAX_SEQUENCE_BYTES = 4;

    private final Object lock = new Object();
    private final byte[] buffer;
    private int size;
    private boolean truncated;
    /** The StackOverflowError a write saw last, or null; one field store in the handler. */
    private StackOverflowError torn;

    public OutputCap(int maxBytes) {
        if (maxBytes < 1) {
            throw new IllegalArgumentException("output cap must be positive, got " + maxBytes);
        }
        this.buffer = new byte[maxBytes];
    }

    @Override
    public void write(int b) {
        synchronized (lock) {
            if (size < buffer.length) {
                buffer[size++] = (byte) b;
            } else {
                truncated = true;
            }
        }
    }

    @Override
    public void write(byte[] bytes, int offset, int length) {
        try {
            synchronized (lock) {
                int room = buffer.length - size;
                int kept = length < room ? length : room;
                System.arraycopy(bytes, offset, buffer, size, kept);
                size += kept;
                if (kept < length) {
                    truncated = true;
                }
            }
        } catch (StackOverflowError e) {
            torn = e;
            throw e;
        }
    }

    /** The StackOverflowError a write recorded (a torn write), if any. */
    public Optional<StackOverflowError> tornWrite() {
        return Optional.ofNullable(torn);
    }

    public boolean truncated() {
        synchronized (lock) {
            return truncated;
        }
    }

    /**
     * The kept bytes as UTF-8 text. A character the cap cut in half is dropped rather than shown
     * broken; other malformed bytes become U+FFFD.
     */
    public String text() {
        byte[] kept;
        synchronized (lock) {
            kept = Arrays.copyOf(buffer, size);
        }
        return new String(kept, 0, completeLength(kept), StandardCharsets.UTF_8);
    }

    /** kept.length minus a trailing UTF-8 sequence that is missing its last bytes. */
    private static int completeLength(byte[] kept) {
        int end = kept.length;
        int lead = end - 1;
        while (lead >= 0 && end - lead < MAX_SEQUENCE_BYTES && (kept[lead] & CONTINUATION_MASK) == CONTINUATION_BITS) {
            lead--;
        }
        if (lead < 0) {
            return end;
        }
        int expected = sequenceLength(kept[lead]);
        return end - lead < expected ? lead : end;
    }

    private static int sequenceLength(byte lead) {
        int b = lead & 0xFF;
        if (b >= 0xF0) {
            return 4;
        }
        if (b >= 0xE0) {
            return 3;
        }
        if (b >= 0xC0) {
            return 2;
        }
        return 1;
    }
}
