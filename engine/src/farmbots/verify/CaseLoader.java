package farmbots.verify;

import java.util.Collections;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

/**
 * The player's compiled classes, ready to be loaded once per hidden case (AGENTS.md §5.3: a fresh
 * ClassLoader per test case). Every {@link #newLoader()} is a new {@link PlayerClassLoader}: child-first for
 * the player's class names only, each class defined anew from the compiled bytes, so static fields start
 * from their initial values in every case and nothing a case leaves in them reaches the next. Everything
 * else (the JDK, farmbots.api) comes from the engine's own loader and is shared.
 */
public final class CaseLoader {
    private final Map<String, byte[]> classes;
    private final Set<String> names;

    /** Copies the class files in: later changes to the caller's map or arrays change nothing here. */
    public CaseLoader(Map<String, byte[]> classes) {
        Objects.requireNonNull(classes, "classes");
        Map<String, byte[]> copy = new TreeMap<>();
        for (Map.Entry<String, byte[]> entry : classes.entrySet()) {
            copy.put(entry.getKey(), entry.getValue().clone());
        }
        this.classes = Collections.unmodifiableMap(copy);
        this.names = Collections.unmodifiableSet(new TreeSet<>(copy.keySet()));
    }

    /** The binary names of the player's classes, sorted. */
    public Set<String> classNames() {
        return names;
    }

    /** A new loader for one case. PlayerClassLoader keeps the arrays it is given; they never change after the constructor. */
    public PlayerClassLoader newLoader() {
        return new PlayerClassLoader(classes);
    }
}
