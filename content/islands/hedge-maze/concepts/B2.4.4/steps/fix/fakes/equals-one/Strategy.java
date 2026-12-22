public class Strategy {
    public int cuts(int length) {
        if (length == 1) {
            return 0;
        }
        return 1 + cuts(length / 2) + cuts(length - length / 2);
    }
}
