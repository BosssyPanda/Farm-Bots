package farmbots.files;

import farmbots.core.VirtualFolder;
import farmbots.verify.PlayerClassLoader;

/**
 * Finds the Archive folder of the case that is calling a file shim: the folder its player class loader holds
 * (docs/content/files.md, point 6). The shims keep no static state, so cases never share a folder, and player code
 * has no way to hand a shim another folder: the loader is found from the call stack, not from an argument.
 */
final class Archive {
    private static final StackWalker WALKER = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE);

    private Archive() {
    }

    static VirtualFolder folder() {
        PlayerClassLoader loader = WALKER.walk(frames -> frames.map(frame -> frame.getDeclaringClass().getClassLoader())
                .filter(found -> found instanceof PlayerClassLoader).map(found -> (PlayerClassLoader) found).findFirst())
                .orElseThrow(() -> new IllegalStateException("a file type was used outside player code"));
        VirtualFolder folder = loader.folder();
        if (folder == null) {
            throw new IllegalStateException("this run has no Archive folder");
        }
        return folder;
    }

    /** The file's text; FileNotFoundException when the Archive has no such file, worded as Java words it. */
    static String open(String name) throws FileNotFoundException {
        String text = folder().read(name);
        if (text == null) {
            throw new FileNotFoundException(name + " (No such file or directory)");
        }
        return text;
    }

    /** Adds text to a file, or makes the file; a full folder is an IOException, as a full disk is. */
    static void append(String name, String text) throws IOException {
        try {
            folder().append(name, text);
        } catch (VirtualFolder.FullException e) {
            throw new IOException(e.getMessage());
        }
    }

    /** Makes the file with this text, replacing one of the same name. */
    static void create(String name, String text) throws IOException {
        try {
            folder().set(name, text);
        } catch (VirtualFolder.FullException e) {
            throw new IOException(e.getMessage());
        }
    }
}
