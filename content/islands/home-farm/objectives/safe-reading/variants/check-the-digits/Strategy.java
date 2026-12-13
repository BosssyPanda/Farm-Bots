public class Strategy {
    // True when the text is one or more digits and nothing else.
    public boolean allDigits(String text) {
        if (text.length() == 0) {
            return false;
        }
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < '0' || c > '9') {
                return false;
            }
        }
        return true;
    }

    public int reading(String text) {
        if (!allDigits(text)) {
            return -1;
        }
        return Integer.parseInt(text);
    }

    public int share(String crops, String baskets) {
        if (!allDigits(crops) || !allDigits(baskets)) {
            return -1;
        }
        int count = Integer.parseInt(baskets);
        if (count == 0) {
            return -2;
        }
        return Integer.parseInt(crops) / count;
    }
}
