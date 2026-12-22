package farmbots.files;

/** Stands in for java.util.InputMismatchException: a Scanner token that is not the number asked for. */
public class InputMismatchException extends java.util.NoSuchElementException {
    private static final long serialVersionUID = 1L;

    public InputMismatchException() {
    }

    public InputMismatchException(String message) {
        super(message);
    }
}
