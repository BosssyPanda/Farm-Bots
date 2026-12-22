package farmbots.files;

/** Stands in for java.io.Reader: the part of it the lesson's readers share. Characters come out one at a time. */
public abstract class Reader {
    protected Reader() {
    }

    /** The next character, or -1 at the end of the file. */
    public abstract int read() throws IOException;

    /** Whether read() would not have to wait: for a file in the Archive, whether a character is left. */
    public abstract boolean ready() throws IOException;

    public abstract void close() throws IOException;
}
