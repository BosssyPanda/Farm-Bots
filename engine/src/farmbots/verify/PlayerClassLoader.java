package farmbots.verify;

import java.util.Map;
import java.util.Set;

/**
 * Defines the player's compiled classes, named "player" so stack frames and errors show where code came
 * from. Child-first for player class names only; everything else (the JDK, farmbots.api) comes from
 * the engine's own loader.
 */
public final class PlayerClassLoader extends ClassLoader {
    private final Map<String, byte[]> classes;

    public PlayerClassLoader(Map<String, byte[]> classes) {
        super("player", PlayerClassLoader.class.getClassLoader());
        this.classes = Map.copyOf(classes);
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
