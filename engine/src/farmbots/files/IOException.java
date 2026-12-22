package farmbots.files;

/** Stands in for java.io.IOException in player code (docs/content/files.md): the same four constructors. */
public class IOException extends Exception {
    private static final long serialVersionUID = 1L;

    public IOException() {
    }

    public IOException(String message) {
        super(message);
    }

    public IOException(String message, Throwable cause) {
        super(message, cause);
    }

    public IOException(Throwable cause) {
        super(cause);
    }

    /** Java prints the real class's name, and so does a program that prints the exception (docs/content/files.md). */
    @Override
    public String toString() {
        String message = getLocalizedMessage();
        return message == null ? "java.io.IOException" : "java.io.IOException: " + message;
    }
}
