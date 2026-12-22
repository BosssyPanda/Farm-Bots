public class Strategy {
    // || is OR: true when at least 1 side is true. ! is NOT: it flips true and false.
    // XOR (exclusive OR) is true when exactly 1 input is true.
    public boolean xor(boolean a, boolean b) {
        return (a || b) && !(a && b);
    }

    // column() asks xor about each row and writes the answers as 1 (true) and 0 (false).
    public String column() {
        boolean[] a = {false, false, true, true};
        boolean[] b = {false, true, false, true};
        String column = "";
        for (int row = 0; row < 4; row++) {
            if (xor(a[row], b[row])) {
                column = column + "1";
            } else {
                column = column + "0";
            }
        }
        return column;
    }
}
