public class Strategy {
    // NAND is NOT AND. NOR is NOT OR. XNOR is NOT XOR.
    public boolean nor(boolean a, boolean b) {
        return !(a /*<edit>*/!=/*</edit>*/ b);
    }

    // column() asks nor about each row and writes the answers as 1 (true) and 0 (false).
    public String column() {
        boolean[] a = {false, false, true, true};
        boolean[] b = {false, true, false, true};
        String column = "";
        for (int row = 0; row < 4; row++) {
            if (nor(a[row], b[row])) {
                column = column + "1";
            } else {
                column = column + "0";
            }
        }
        return column;
    }
}
