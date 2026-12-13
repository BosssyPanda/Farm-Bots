public class Strategy {
    // Run-length encoding: each run of the same letter becomes the run's length, then the letter.
    // compress("WWWWCCP") is "4W2C1P". An empty row gives "".
    public String compress(String row) {
        if (row.length() == 0) {
            return "";
        }
        StringBuilder packed = new StringBuilder();
        char current = row.charAt(0);
        int count = 1;
        for (int i = 1; i < row.length(); i++) {
            if (row.charAt(i) == current) {
                count++;
            } else {
                packed.append(count);
                packed.append(current);
                current = row.charAt(i);
                count = 1;
            }
        }
        packed.append(count);
        packed.append(current);
        return packed.toString();
    }

    // The reverse: expand("4W2C1P") is "WWWWCCP". A length can have two digits: expand("12W") is twelve W.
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
