package farmbots.verify;

import farmbots.core.Diagnostic;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * A method of the player's Strategy that the harness calls itself (a HARNESS requiresMethod rule, M1 step
 * 4), such as {@code int find(Ledger ledger, int target)}. find() resolves it without running player code:
 * declared in Strategy with exactly these parameter types and this return type, whatever its access; an
 * instance method also needs a public no-argument constructor. invoke() constructs a new Strategy for an
 * instance method (so constructors and initializers run inside the case's budget) and calls the method;
 * reflection wrappers are removed, so the player's own throwable comes out, as in {@link EntryPoint}.
 */
public final class PlayerMethod {
    private final Constructor<?> constructor;
    private final Method method;

    private PlayerMethod(Constructor<?> constructor, Method method) {
        this.constructor = constructor;
        this.method = method;
    }

    /** Strategy's method name(params) returning returns, among the loader's classes; empty when there is no such method. */
    public static Optional<PlayerMethod> find(PlayerClassLoader loader, String name, List<Class<?>> params, Class<?> returns) {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(returns, "returns");
        if (!loader.classNames().contains(EntryPoint.CLASS_NAME)) {
            return Optional.empty();
        }
        Class<?> type;
        try {
            type = Class.forName(EntryPoint.CLASS_NAME, false, loader);
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("the compiled class " + EntryPoint.CLASS_NAME + " could not be loaded", e);
        }
        Method method;
        try {
            method = type.getDeclaredMethod(name, params.toArray(new Class<?>[0]));
        } catch (NoSuchMethodException e) {
            return Optional.empty();
        }
        if (method.getReturnType() != returns) {
            return Optional.empty();
        }
        method.setAccessible(true);
        if (Modifier.isStatic(method.getModifiers())) {
            return Optional.of(new PlayerMethod(null, method));
        }
        int modifiers = type.getModifiers();
        if (!Modifier.isPublic(modifiers) || Modifier.isAbstract(modifiers) || type.isInterface()) {
            return Optional.empty();
        }
        try {
            return Optional.of(new PlayerMethod(type.getConstructor(), method));
        } catch (NoSuchMethodException e) {
            return Optional.empty();
        }
    }

    /**
     * The compile_error diagnostic for a program without the method the harness calls. Like EntryPoint.missing() it
     * has no place (no file, line 0): the method is looked up by reflection, so no line holds the mistake.
     */
    public static Diagnostic missing(String signature) {
        return new Diagnostic("entry-point", null, 0, 0, 0, 0,
                "Strategy.java needs public class Strategy with a public no-argument constructor and the method " + signature + ".", null, null);
    }

    /** Calls the method: on a new Strategy for an instance method. Whatever the player's code throws comes out as it was thrown. */
    public Object invoke(Object... args) throws Throwable {
        try {
            Object target = constructor == null ? null : constructor.newInstance();
            return method.invoke(target, args);
        } catch (InvocationTargetException e) {
            throw e.getCause();
        } catch (ExceptionInInitializerError e) {
            throw e.getCause() == null ? e : e.getCause();
        }
    }
}
