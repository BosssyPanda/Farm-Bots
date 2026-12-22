public class Strategy {
    public int cuts(int length) {
        if (length < 3) {
            return 0;
        }
        return 1 + cuts(length / 2) + cuts(length - length / 2);
    }
}
