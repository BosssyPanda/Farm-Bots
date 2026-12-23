public class Strategy {
    // Run-length encoding: each run of the same letter becomes the run's length, then the letter.
    // compress("WWWWCCP") is "4W2C1P". An empty row gives "".
    public String compress(String row) {
        StringBuilder packed = new StringBuilder();
        int count = 0;
        for (int i = 0; i < row.length(); i++) {
            count++;
            // Write here, in this order:
            // 1. an if that is true on the last index, or when the next letter is different
            // 2. inside it: add count to packed, add the letter, put count back to 0
            if (i == row.length() - 1 || row.charAt(i + 1) != row.charAt(i)) {
                packed.append(count);
                packed.append(row.charAt(i));
                count = 0;
            }
        }
        return packed.toString();
    }

    // The reverse: expand("4W2C1P") is "WWWWCCP". A length can have 2 digits: expand("12W") is 12 W.
    // This method is written for you: you worked on it in the steps before.
    public String expand(String packed) {
        StringBuilder row = new StringBuilder();
        int count = 0;
        for (int i = 0; i < packed.length(); i++) {
            char c = packed.charAt(i);
            if (c >= '0' && c <= '9') {
                count = count * 10 + (c - '0');
            } else {
                for (int k = 0; k < count; k++) {
                    row.append(c);
                }
                count = 0;
            }
        }
        return row.toString();
    }
}
