public class Strategy {
    public long cutCost(int length) {
        if (length <= 2) {
            return 0;
        }
        return length + cutCost(length / 2) + cutCost(length - length / 2);
    }

    public int layers(int length) {
        if (length <= 2) {
            return 0;
        }
        int left = layers(length / 2);
        int right = layers(length - length / 2);
        return 1 + Math.max(left, right);
    }
}
