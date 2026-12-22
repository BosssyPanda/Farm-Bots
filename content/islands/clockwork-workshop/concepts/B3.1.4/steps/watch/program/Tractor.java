// A class with no constructor, like Cart, gets an empty one for free.
public class Tractor {
    private int fuel;
    // A constructor runs once, when new builds an object.
    // It has the name of the class and no return type.
    public Tractor(int fuel) {
        // fuel is the parameter. this.fuel is the attribute of this object.
        this.fuel = fuel;
    }
    public int fuel() {
        return fuel;
    }
}
