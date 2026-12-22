public class Latch {
    // No getter and no setter for code: no other class can read or change it.
    private int code = 4;
    private boolean open;
    public boolean tryCode(int guess) {
        if (guess == code) {
            open = true;
        }
        return open;
    }
}
