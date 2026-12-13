public class Strategy {
    public long cutCost(int length) {
        if (length > 2) {
            return length + cutCost(length / 2) + cutCost(length - length / 2);
        }
        return 0;
    }

    public int layers(int length) {
        if (length > 2) {
            // The right piece is never shorter than the left one, so its chain is the longest: follow only it.
            return 1 + layers(length - length / 2);
        }
        return 0;
    }
}
