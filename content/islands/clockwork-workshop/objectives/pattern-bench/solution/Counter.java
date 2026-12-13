// Given. You do not change this file.
public class Counter implements Listener {
    private int total;

    @Override
    public void heard(int rings) {
        total = total + rings;
    }

    public int total() {
        return total;
    }
}
