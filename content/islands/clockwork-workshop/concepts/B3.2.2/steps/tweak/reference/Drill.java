// Overloading (static polymorphism): 2 methods, 1 name, different parameter lists.
// Java picks the one that matches the call's arguments, when it compiles the program.
public class Drill extends Tool {
    @Override
    public int work(int minutes) {
        return minutes * 4;
    }
    public int work(int minutes, int speed) {
        return minutes * speed;
    }
}
