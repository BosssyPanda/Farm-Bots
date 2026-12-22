package farmbots.files;

/** Stands in for java.io.Writer: the part of it the lesson's writers share. */
public abstract class Writer {
    protected Writer() {
    }

    public abstract void write(String text) throws IOException;

    public abstract void write(int character) throws IOException;

    /** Adds the text and returns this writer, so calls can chain. */
    public Writer append(CharSequence text) throws IOException {
        write(String.valueOf(text));
        return this;
    }

    public abstract void flush() throws IOException;

    public abstract void close() throws IOException;
}
