package farmbots.verify;

import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.core.Diagnostic;
import farmbots.core.PlayerProgram;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Optional;
import java.util.Set;

/**
 * Every program starts at {@code public class Strategy} with {@code public void run(Drone drone, Farm farm)}
 * and a public no-argument constructor. find() checks that without running player code; run()
 * constructs the Strategy and calls run, so static initializers and constructors run inside the run's
 * budget. Reflection wrappers are removed: the player's own throwable comes out.
 */
public final class EntryPoint implements PlayerProgram {
    public static final String CLASS_NAME = "Strategy";
    public static final String METHOD_NAME = "run";

    private final Constructor<?> constructor;
    private final Method method;

    private EntryPoint(Constructor<?> constructor, Method method) {
        this.constructor = constructor;
        this.method = method;
    }

    /** The entry point among the loader's classes, or empty when there is no usable one. */
    public static Optional<EntryPoint> find(PlayerClassLoader loader) {
        if (!loader.classNames().contains(CLASS_NAME)) {
            return Optional.empty();
        }
        Class<?> type;
        try {
            type = Class.forName(CLASS_NAME, false, loader);
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("the compiled class " + CLASS_NAME + " could not be loaded", e);
        }
        int modifiers = type.getModifiers();
        if (!Modifier.isPublic(modifiers) || Modifier.isAbstract(modifiers) || type.isInterface()) {
            return Optional.empty();
        }
        try {
            Constructor<?> constructor = type.getConstructor();
            Method method = type.getMethod(METHOD_NAME, Drone.class, Farm.class);
            if (Modifier.isStatic(method.getModifiers()) || method.getReturnType() != void.class) {
                return Optional.empty();
            }
            return Optional.of(new EntryPoint(constructor, method));
        } catch (NoSuchMethodException e) {
            return Optional.empty();
        }
    }

    /**
     * The compile_error diagnostic for a program without a usable entry point. It has no place (no file, line 0):
     * the entry point is looked up by reflection, so no line holds the mistake, and the screen marks none.
     */
    public static Diagnostic missing() {
        return new Diagnostic("entry-point", null, 0, 0, 0, 0,
                "Strategy.java needs public class Strategy with a public no-argument constructor and the method "
                        + "public void run(Drone drone, Farm farm).", null, null);
    }

    /**
     * The first stack frame in a player class that has a line number: where a runtime error happened in the
     * player's code. A StackOverflowError is the exception: where it strikes (which line of the recursive method
     * is on top) differs from one JVM to the next, so it names the oldest player frame the trace kept, the call
     * that keeps recursing, and the same program gives the same line every time.
     * Calls getStackTrace(), which player code can override: callers guard against that.
     */
    public static Optional<StackTraceElement> playerFrame(Throwable thrown, Set<String> playerClasses) {
        StackTraceElement[] frames = thrown.getStackTrace();
        boolean overflow = thrown instanceof StackOverflowError;
        StackTraceElement found = null;
        for (StackTraceElement frame : frames) {
            if (playerClasses.contains(frame.getClassName()) && frame.getLineNumber() > 0) {
                found = frame;
                if (!overflow) {
                    break;
                }
            }
        }
        return Optional.ofNullable(found);
    }

    @Override
    public void run(Drone drone, Farm farm) throws Throwable {
        try {
            method.invoke(constructor.newInstance(), drone, farm);
        } catch (InvocationTargetException e) {
            throw e.getCause();
        } catch (ExceptionInInitializerError e) {
            throw e.getCause() == null ? e : e.getCause();
        }
    }
}
