package farmbots.files;

/**
 * Stands in for java.io.FileWriter: writes a file of the Archive folder. As in Java, opening it makes the file (empty,
 * unless append is true) and the text waits in a buffer until flush() or close(), or until 8192 characters are waiting:
 * a writer that is never closed loses its last lines.
 */
public class FileWriter extends Writer {
    private static final int BUFFER = 8192;
    private final String name;
    private final StringBuilder waiting = new StringBuilder();
    private boolean closed;

    public FileWriter(String fileName) throws IOException {
        this(fileName, false);
    }

    public FileWriter(String fileName, boolean append) throws IOException {
        this.name = farmbots.core.VirtualFolder.checkName(fileName);
        start(append);
    }

    public FileWriter(File file) throws IOException {
        this(file, false);
    }

    public FileWriter(File file, boolean append) throws IOException {
        this.name = file.name();
        start(append);
    }

    private void start(boolean append) throws IOException {
        if (!append || !Archive.folder().exists(name)) {
            Archive.create(name, "");
        }
    }

    @Override
    public void write(String text) throws IOException {
        open();
        waiting.append(text);
        if (waiting.length() >= BUFFER) {
            flush();
        }
    }

    @Override
    public void write(int character) throws IOException {
        open();
        waiting.append((char) character);
        if (waiting.length() >= BUFFER) {
            flush();
        }
    }

    @Override
    public void flush() throws IOException {
        open();
        if (waiting.length() > 0) {
            Archive.append(name, waiting.toString());
            waiting.setLength(0);
        }
    }

    @Override
    public void close() throws IOException {
        if (!closed) {
            flush();
            closed = true;
        }
    }

    private void open() throws IOException {
        if (closed) {
            throw new IOException("Stream closed");
        }
    }
}
