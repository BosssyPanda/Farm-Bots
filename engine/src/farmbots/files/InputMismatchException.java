package farmbots.files;

/** Stands in for java.util.InputMismatchException: a Scanner token that is not the number asked for. */
public class InputMismatchException extends java.util.NoSuchElementException {
    private static final long serialVersionUID = 1L;

    public InputMismatchException() {
    }

    public InputMismatchException(String message) {
        super(message);
    }

    /** Java prints the real class's name, and so does a program that prints the exception (docs/content/files.md). */
    @Override
    public String toString() {
        String message = getLocalizedMessage();
        return message == null ? "java.util.InputMismatchException" : "java.util.InputMismatchException: " + message;
    }
}
