public class Strategy {
    public String expand(String packed) {
        StringBuilder row = new StringBuilder();
        int count = 0;
        for (int i = 0; i < packed.length(); i++) {
            char c = packed.charAt(i);
            // Chars are numbers underneath, so this tests for a digit.
            if (c >= '0' && c <= '9') {
                // c - '0' is the digit's value. Each new digit moves
                // the digits read so far 1 place to the left.
                count = count * /*<edit>*/10/*</edit>*/ + (c - '0');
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
