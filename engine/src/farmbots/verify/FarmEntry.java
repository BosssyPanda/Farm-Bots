package farmbots.verify;

import farmbots.api.Drone;
import farmbots.api.Farm;
import farmbots.core.FarmWorld;
import farmbots.core.PlayerProgram;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.Optional;

/**
 * The Farm Program's entry point (farm mode): {@link EntryPoint}'s class Strategy with {@code public void run(Drone
 * drone, Farm farm)}, plus the optional {@code public int packs(int crops)} the Packing Press asks. run() builds the
 * one Strategy object, hands the press its packs method (the same object, so fields it keeps are shared with
 * run) and calls run. Like EntryPoint it removes the reflection wrappers: the player's own throwable comes out.
 */
public final class FarmEntry implements PlayerProgram {
    public static final String PACKS_METHOD = "packs";

    private final Constructor<?> constructor;
    private final Method run;
    /** null: the program has no usable packs method. */
    private final Method packs;

    private FarmEntry(Constructor<?> constructor, Method run, Method packs) {
        this.constructor = constructor;
        this.run = run;
        this.packs = packs;
    }

    /** The Farm Program's entry point among the loader's classes, or empty when it has no usable class Strategy with run. */
    public static Optional<FarmEntry> find(PlayerClassLoader loader) {
        Optional<EntryPoint> plain = EntryPoint.find(loader);
        if (plain.isEmpty()) {
            return Optional.empty();
        }
        try {
            Class<?> type = Class.forName(EntryPoint.CLASS_NAME, false, loader);
            Constructor<?> constructor = type.getConstructor();
            Method run = type.getMethod(EntryPoint.METHOD_NAME, Drone.class, Farm.class);
            Method packs = null;
            try {
                Method candidate = type.getMethod(PACKS_METHOD, int.class);
                if (candidate.getReturnType() == int.class && !Modifier.isAbstract(candidate.getModifiers())) {
                    packs = candidate;
                }
            } catch (NoSuchMethodException e) {
                // No packs method: the Packing Press then stops the run with its one plain line.
            }
            return Optional.of(new FarmEntry(constructor, run, packs));
        } catch (ClassNotFoundException | NoSuchMethodException e) {
            throw new IllegalStateException("the compiled class " + EntryPoint.CLASS_NAME + " could not be used", e);
        }
    }

    @Override
    public void run(Drone drone, Farm farm) throws Throwable {
        try {
            Object program = constructor.newInstance();
            if (packs != null && farm instanceof FarmWorld world) {
                world.setPacker(crops -> callPacks(program, crops));
            }
            run.invoke(program, drone, farm);
        } catch (InvocationTargetException e) {
            throw e.getCause();
        } catch (ExceptionInInitializerError e) {
            throw e.getCause() == null ? e : e.getCause();
        }
    }

    private int callPacks(Object program, int crops) {
        try {
            return (Integer) (Modifier.isStatic(packs.getModifiers()) ? packs.invoke(null, crops) : packs.invoke(program, crops));
        } catch (InvocationTargetException e) {
            Throwable cause = e.getCause();
            if (cause instanceof RuntimeException runtime) {
                throw runtime;
            }
            if (cause instanceof Error error) {
                throw error;
            }
            throw new IllegalStateException(cause);
        } catch (IllegalAccessException e) {
            throw new IllegalStateException(e);
        }
    }
}
