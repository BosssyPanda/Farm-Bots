package farmbots.files;

import java.util.NoSuchElementException;

/**
 * Stands in for java.util.Scanner on the Archive folder (docs/content/files.md): reads a file, or a String, as words
 * (separated by white space) and as lines. It reads the whole file when it is made. Like Java's, nextInt() on a word
 * that is not a whole number throws InputMismatchException and leaves the word to be read again.
 */
public class Scanner {
    private final String text;
    private int position;
    private boolean closed;

    public Scanner(File file) throws FileNotFoundException {
        this.text = Archive.open(file.name());
    }

    public Scanner(String source) {
        this.text = java.util.Objects.requireNonNull(source, "source");
    }

    public boolean hasNext() {
        open();
        return wordStart() < text.length();
    }

    public String next() {
        open();
        int start = wordStart();
        if (start >= text.length()) {
            throw new NoSuchElementException();
        }
        int end = wordEnd(start);
        position = end;
        return text.substring(start, end);
    }

    public boolean hasNextLine() {
        open();
        return position < text.length();
    }

    public String nextLine() {
        open();
        if (position >= text.length()) {
            throw new NoSuchElementException("No line found");
        }
        int end = position;
        while (end < text.length() && text.charAt(end) != '\n' && text.charAt(end) != '\r') {
            end++;
        }
        String line = text.substring(position, end);
        if (end < text.length() && text.charAt(end) == '\r' && end + 1 < text.length() && text.charAt(end + 1) == '\n') {
            end++;
        }
        position = Math.min(end + 1, text.length());
        return line;
    }

    public boolean hasNextInt() {
        open();
        return peek(true) != null;
    }

    public int nextInt() {
        open();
        return (Integer) take(true);
    }

    public boolean hasNextDouble() {
        open();
        return peek(false) != null;
    }

    public double nextDouble() {
        open();
        return (Double) take(false);
    }

    public void close() {
        closed = true;
    }

    private Object take(boolean whole) {
        int start = wordStart();
        if (start >= text.length()) {
            throw new NoSuchElementException();
        }
        int end = wordEnd(start);
        Object value = parse(text.substring(start, end), whole);
        if (value == null) {
            throw new InputMismatchException("For input string: \"" + text.substring(start, end) + "\"");
        }
        position = end;
        return value;
    }

    private Object peek(boolean whole) {
        int start = wordStart();
        return start >= text.length() ? null : parse(text.substring(start, wordEnd(start)), whole);
    }

    private static Object parse(String word, boolean whole) {
        if (!whole && !word.matches("[+-]?(\\d+\\.?\\d*|\\.\\d+)([eE][+-]?\\d+)?")) {
            return null;
        }
        try {
            return whole ? (Object) Integer.valueOf(word) : (Object) Double.valueOf(word);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private int wordStart() {
        int i = position;
        while (i < text.length() && Character.isWhitespace(text.charAt(i))) {
            i++;
        }
        return i;
    }

    private int wordEnd(int start) {
        int i = start;
        while (i < text.length() && !Character.isWhitespace(text.charAt(i))) {
            i++;
        }
        return i;
    }

    private void open() {
        if (closed) {
            throw new IllegalStateException("Scanner closed");
        }
    }
}
