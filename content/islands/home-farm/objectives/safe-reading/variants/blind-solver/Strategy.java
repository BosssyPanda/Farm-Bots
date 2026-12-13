public class Strategy {
    public int reading(String text) {
        try {
            return Integer.parseInt(text);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    public int share(String crops, String baskets) {
        int total;
        int count;
        try {
            total = Integer.parseInt(crops);
            count = Integer.parseInt(baskets);
        } catch (NumberFormatException e) {
            return -1;
        }
        try {
            return total / count;
        } catch (ArithmeticException e) {
            return -2;
        }
    }
}
