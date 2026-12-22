package farmbots.files;

/** Stands in for java.io.BufferedWriter: collects text and hands it to the writer it wraps at flush() or close(). */
public class BufferedWriter extends Writer {
    private static final int BUFFER = 8192;
    private final Writer target;
    private final StringBuilder waiting = new StringBuilder();
    private boolean closed;

    public BufferedWriter(Writer target) {
        this.target = java.util.Objects.requireNonNull(target, "target");
    }

    @Override
    public void write(String text) throws IOException {
        open();
        waiting.append(text);
        if (waiting.length() >= BUFFER) {
            push();
        }
    }

    @Override
    public void write(int character) throws IOException {
        open();
        waiting.append((char) character);
        if (waiting.length() >= BUFFER) {
            push();
        }
    }

    /** Ends the line with a line break (always \n in the Archive). */
    public void newLine() throws IOException {
        write("\n");
    }

    @Override
    public void flush() throws IOException {
        open();
        push();
        target.flush();
    }

    @Override
    public void close() throws IOException {
        if (!closed) {
            try {
                push();
            } finally {
                closed = true;
                target.close();
            }
        }
    }

    private void push() throws IOException {
        if (waiting.length() > 0) {
            String text = waiting.toString();
            waiting.setLength(0);
            target.write(text);
        }
    }

    private void open() throws IOException {
        if (closed) {
            throw new IOException("Stream closed");
        }
    }
}
