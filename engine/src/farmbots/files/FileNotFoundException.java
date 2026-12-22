package farmbots.files;

/** Stands in for java.io.FileNotFoundException in player code: thrown when a file to read is not in the Archive folder. */
public class FileNotFoundException extends IOException {
    private static final long serialVersionUID = 1L;

    public FileNotFoundException() {
    }

    public FileNotFoundException(String message) {
        super(message);
    }

    /** Java prints the real class's name, and so does a program that prints the exception (docs/content/files.md). */
    @Override
    public String toString() {
        String message = getLocalizedMessage();
        return message == null ? "java.io.FileNotFoundException" : "java.io.FileNotFoundException: " + message;
    }
}
