// Design pattern: a named, tested way to solve a common problem. Singleton: only 1 Registry can exist.
public class Registry {
    private static Registry instance; // static: 1 copy, shared by the whole class.
    private int total;
    private Registry() { // private constructor: no other class can write new Registry().
    }
    public static Registry getInstance() { // static method: call it on the class, no object needed.
        if (instance == null) { // null means no object yet.
            instance = new Registry(); // built only the first time.
        }
        return instance;
    }
    public void add(Drone drone) {
        total = total + 1;
        drone.watch("count", total);
        drone.moveEast();
    }
}
