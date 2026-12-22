package farmbots.core;

import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.Objects;
import java.util.TreeMap;
import java.util.regex.Pattern;

/**
 * The Archive's virtual folder (docs/content/files.md): plain file names to text, held in memory, one per run or
 * hidden case. It is the only place player code can read or write files: the shim types of farmbots.files (File,
 * FileReader, Scanner, FileWriter and kin) touch nothing else. A hidden case fills it from its {@link Plot}; a check
 * reads what the player left through {@link #snapshot()}. Names are plain ({@link #checkName}); the folder holds at
 * most {@link #MAX_FILES} files and {@link #MAX_CHARS} characters in all. Methods are synchronized: the run's
 * thread writes, the watchdog's may read.
 */
public final class VirtualFolder {
    public static final int MAX_FILES = 16;
    public static final int MAX_CHARS = 64 * 1024;
    public static final int MAX_NAME = 40;
    private static final Pattern PLAIN_NAME = Pattern.compile("[A-Za-z0-9_-]+(\\.[A-Za-z0-9]+)?");

    /** Thrown when a write would pass the folder's limits; the shim types turn it into an IOException. */
    public static final class FullException extends RuntimeException {
        private static final long serialVersionUID = 1L;

        FullException(String message) {
            super(message);
        }
    }

    private final TreeMap<String, String> files = new TreeMap<>();

    public VirtualFolder() {
    }

    /** A folder holding these files; every name must be plain and the limits hold. */
    public VirtualFolder(Map<String, String> initial) {
        for (Map.Entry<String, String> file : Objects.requireNonNull(initial, "initial").entrySet()) {
            checkName(file.getKey());
            files.put(file.getKey(), Objects.requireNonNull(file.getValue(), "a file's text"));
        }
        checkLimits();
    }

    /**
     * A plain file name: letters, digits, "_" and "-", then at most one dot and a short ending, 40 characters at most.
     * Anything else, "../x", "/x" or "a/b" included, is refused with a sentence the player can act on.
     */
    public static String checkName(String name) {
        Objects.requireNonNull(name, "name");
        if (name.length() > MAX_NAME || !PLAIN_NAME.matcher(name).matches()) {
            throw new IllegalArgumentException("\"" + (name.length() > MAX_NAME ? name.substring(0, MAX_NAME) + "..." : name)
                    + "\" is not a plain file name. The Archive keeps every file in one folder: use a name such as harvest.txt.");
        }
        return name;
    }

    public synchronized boolean exists(String name) {
        return files.containsKey(name);
    }

    /** The file's text, or null when there is no such file. */
    public synchronized String read(String name) {
        return files.get(name);
    }

    /** Makes the file with this text, replacing one of the same name. */
    public synchronized void set(String name, String text) {
        String before = files.put(name, Objects.requireNonNull(text, "text"));
        try {
            checkLimits();
        } catch (FullException e) {
            if (before == null) {
                files.remove(name);
            } else {
                files.put(name, before);
            }
            throw e;
        }
    }

    /** Adds text to the end of the file, making it when it is not there. */
    public synchronized void append(String name, String text) {
        String before = files.get(name);
        set(name, before == null ? text : before + text);
    }

    /** The file's size in bytes (UTF-8), or 0 when there is no such file. */
    public synchronized long length(String name) {
        String text = files.get(name);
        return text == null ? 0 : text.getBytes(StandardCharsets.UTF_8).length;
    }

    /** A copy of every file, by name in alphabetical order. */
    public synchronized Map<String, String> snapshot() {
        return Collections.unmodifiableMap(new TreeMap<>(files));
    }

    private void checkLimits() {
        if (files.size() > MAX_FILES) {
            throw new FullException("The Archive folder holds at most " + MAX_FILES + " files.");
        }
        long chars = 0;
        for (String text : files.values()) {
            chars += text.length();
        }
        if (chars > MAX_CHARS) {
            throw new FullException("The Archive folder is full: it holds at most " + MAX_CHARS / 1024 + " KB of text.");
        }
    }
}
