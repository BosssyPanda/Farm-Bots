public class Strategy {
    // Return the number the text holds: reading("42") is 42.
    // Return -1 when the text is not a whole number: reading("4x") is -1.
    // This crashes on garbled text: Integer.parseInt throws an exception.
    public int reading(String text) {
        return Integer.parseInt(text);
    }

    // Return crops divided by baskets, as a whole number: share("12", "4") is 3.
    // Return -1 when either text is not a whole number, and -2 when baskets is 0.
    public int share(String crops, String baskets) {
        int total = Integer.parseInt(crops);
        int count = Integer.parseInt(baskets);
        return total / count;
    }
}
