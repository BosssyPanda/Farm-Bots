public class Strategy {
    // Run-length encoding: each run of the same letter becomes the run's length, then the letter.
    // compress("WWWWCCP") is "4W2C1P". An empty row gives "".
    public String compress(String row) {
        StringBuilder packed = new StringBuilder();
        int start = 0;
        while (start < row.length()) {
            int end = start;
            while (end < row.length() && row.charAt(end) == row.charAt(start)) {
                end++;
            }
            packed.append(end - start);
            packed.append(row.charAt(start));
            start = end;
        }
        return packed.toString();
    }

    // The reverse: expand("4W2C1P") is "WWWWCCP". A length can have two digits: expand("12W") is twelve W.
    public String expand(String packed) {
        StringBuilder row = new StringBuilder();
        int position = 0;
        while (position < packed.length()) {
            int letterAt = position;
            while (packed.charAt(letterAt) >= '0' && packed.charAt(letterAt) <= '9') {
                letterAt++;
            }
            int count = Integer.parseInt(packed.substring(position, letterAt));
            for (int k = 0; k < count; k++) {
                row.append(packed.charAt(letterAt));
            }
            position = letterAt + 1;
        }
        return row.toString();
    }
}
