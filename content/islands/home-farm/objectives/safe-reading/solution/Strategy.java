public class Strategy {
    // Return the number the text holds, or -1 when the text is not a whole number:
    // reading("42") is 42 and reading("4x") is -1.
    public int reading(String text) {
        try {
            return Integer.parseInt(text);
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    // Return crops divided by baskets; -1 when either text is not a whole number, -2 when baskets is 0:
    // share("12", "4") is 3.
    public int share(String crops, String baskets) {
        try {
            int total = Integer.parseInt(crops);
            int count = Integer.parseInt(baskets);
            return total / count;
        } catch (NumberFormatException e) {
            return -1;
        } catch (ArithmeticException e) {
            return -2;
        }
    }
}
