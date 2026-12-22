package farmbots.files;

import farmbots.core.VirtualFolder;

/**
 * Stands in for java.io.File in player code (docs/content/files.md): a plain name in the Archive folder, never a path.
 * The name is checked when the File is made, so "../x" or "/x" fails at once with a sentence that says what to use.
 */
public class File {
    private final String name;

    public File(String name) {
        this.name = VirtualFolder.checkName(name);
    }

    public boolean exists() {
        return Archive.folder().exists(name);
    }

    public boolean isFile() {
        return exists();
    }

    public String getName() {
        return name;
    }

    /** The size in bytes, 0 when there is no such file, as Java says. */
    public long length() {
        return Archive.folder().length(name);
    }

    @Override
    public String toString() {
        return name;
    }

    String name() {
        return name;
    }
}
