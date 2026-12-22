package farmbots.files;

/** Stands in for java.io.FileNotFoundException in player code: thrown when a file to read is not in the Archive folder. */
public class FileNotFoundException extends IOException {
    private static final long serialVersionUID = 1L;

    public FileNotFoundException() {
    }

    public FileNotFoundException(String message) {
        super(message);
    }
}
