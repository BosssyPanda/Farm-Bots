public class Strategy {
    public int half(int x) {
        return x / 2;
    }

    public int total(int x, int y) {
        return half(y) + x;
    }
}
