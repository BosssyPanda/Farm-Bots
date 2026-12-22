package farmbots.files;

/** Stands in for java.io.BufferedReader: adds readLine() to any reader. A line ends at \n, \r or \r\n. */
public class BufferedReader extends Reader {
    private final Reader source;
    private int pushedBack = NONE;
    private boolean closed;
    private static final int NONE = -2;

    public BufferedReader(Reader source) {
        this.source = java.util.Objects.requireNonNull(source, "source");
    }

    @Override
    public int read() throws IOException {
        open();
        if (pushedBack != NONE) {
            int c = pushedBack;
            pushedBack = NONE;
            return c;
        }
        return source.read();
    }

    /** The next line without its ending, or null at the end of the file. */
    public String readLine() throws IOException {
        open();
        int c = read();
        if (c == -1) {
            return null;
        }
        StringBuilder line = new StringBuilder();
        while (c != -1 && c != '\n' && c != '\r') {
            line.append((char) c);
            c = read();
        }
        if (c == '\r') {
            int next = read();
            if (next != '\n') {
                pushedBack = next;
            }
        }
        return line.toString();
    }

    @Override
    public boolean ready() throws IOException {
        open();
        return pushedBack != NONE && pushedBack != -1 || source.ready();
    }

    @Override
    public void close() throws IOException {
        if (!closed) {
            closed = true;
            source.close();
        }
    }

    private void open() throws IOException {
        if (closed) {
            throw new IOException("Stream closed");
        }
    }
}
