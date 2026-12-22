public class Strategy {
    public boolean xnor(boolean a, boolean b) {
        //<edit>
        // Write 1 line: return true when a and b are the same.
        //</edit>
    }

    // column() asks xnor about each row and writes the answers as 1 (true) and 0 (false).
    public String column() {
        boolean[] a = {false, false, true, true};
        boolean[] b = {false, true, false, true};
        String column = "";
        for (int row = 0; row < 4; row++) {
            if (xnor(a[row], b[row])) {
                column = column + "1";
            } else {
                column = column + "0";
            }
        }
        return column;
    }
}
