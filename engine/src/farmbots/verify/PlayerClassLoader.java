package farmbots.verify;

import farmbots.core.VirtualFolder;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Defines the player's compiled classes, named "player" so stack frames and errors show where code came
 * from. Child-first for player class names only; everything else (the JDK, farmbots.api) comes from
 * the engine's own loader.
 */
public final class PlayerClassLoader extends ClassLoader {
    private static final String NAME = "player";
    /** How JDK messages name this loader: "loader 'player' @4044fb95", the number being its identity hash. */
    private static final String DESCRIBED = "(loader '" + NAME + "') @[0-9a-f]+";

    private final Map<String, byte[]> classes;
    private volatile VirtualFolder folder;

    public PlayerClassLoader(Map<String, byte[]> classes) {
        super(NAME, PlayerClassLoader.class.getClassLoader());
        this.classes = Map.copyOf(classes);
        // The file shims (docs/content/files.md) sit in a package the module does not export; each case loader's own
        // unnamed module gets it, and no one else does.
        Module engine = PlayerClassLoader.class.getModule();
        if (engine.isNamed() && engine.getPackages().contains(FilePackage.NAME)) {
            engine.addExports(FilePackage.NAME, getUnnamedModule());
        }
    }

    /** Gives this case's player code its Archive folder (the one its run session holds); the file shims find it from here. */
    public void attachFolder(VirtualFolder folder) {
        this.folder = Objects.requireNonNull(folder, "folder");
    }

    /** The Archive folder of the case this loader runs, or null when none was attached. */
    public VirtualFolder folder() {
        return folder;
    }

    /**
     * message (from a JDK exception such as ClassCastException) without the identity hash the JDK appends
     * to this loader's name: "of loader 'player' @4044fb95" becomes "of loader 'player'". The hash differs
     * from run to run and from case to case, so it would make verdict bytes differ (M1 step 4 item 7) and
     * put an identity hash in player output. Null stays null.
     */
    public static String withoutIdentity(String message) {
        return message == null ? null : message.replaceAll(DESCRIBED, "$1");
    }

    /** Binary names of the player's classes. */
    public Set<String> classNames() {
        return classes.keySet();
    }

    @Override
    protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
        byte[] bytes = classes.get(name);
        if (bytes == null) {
            return super.loadClass(name, resolve);
        }
        synchronized (getClassLoadingLock(name)) {
            Class<?> loaded = findLoadedClass(name);
            if (loaded == null) {
                loaded = defineClass(name, bytes, 0, bytes.length);
            }
            if (resolve) {
                resolveClass(loaded);
            }
            return loaded;
        }
    }
}
