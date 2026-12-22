// Encapsulation: a class keeps its data together with the methods that guard it.
public class Tank {
    private int level;               // information hiding: private keeps other classes away
    private int capacity = 5;
    public void fill(int litres) {   // like a setter: it changes a private attribute, after checking
        level = level + litres;
        if (level > capacity) {
            level = capacity;
        }
    }
    public int getLevel() {          // a getter reads a private attribute
        return level;
    }
}
