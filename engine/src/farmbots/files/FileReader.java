package farmbots.files;

/** Stands in for java.io.FileReader: reads a file of the Archive folder, a character at a time. */
public class FileReader extends Reader {
    private final String text;
    private int position;
    private boolean closed;

    public FileReader(String fileName) throws FileNotFoundException {
        this.text = Archive.open(farmbots.core.VirtualFolder.checkName(fileName));
    }

    public FileReader(File file) throws FileNotFoundException {
        this.text = Archive.open(file.name());
    }

    @Override
    public int read() throws IOException {
        open();
        return position < text.length() ? text.charAt(position++) : -1;
    }

    @Override
    public boolean ready() throws IOException {
        open();
        return position < text.length();
    }

    @Override
    public void close() {
        closed = true;
    }

    private void open() throws IOException {
        if (closed) {
            throw new IOException("Stream closed");
        }
    }
}
