public class Dial {
    private int level;
    public void set(int value) {
        if (value > 8) {
            level = 8;
        } else if (value < 1) {
            level = 1;
        } else {
            level = value;
        }
    }
    public int get() {
        return level;
    }
}
