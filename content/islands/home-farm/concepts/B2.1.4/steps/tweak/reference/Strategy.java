public class Strategy {
    public int ripeCount(String row) {
        int count = 0;
        for (int i = 0; i /*<edit>*/<=/*</edit>*/ row.length() - 1; i++) {
            if (row.substring(i, i + 1).equals("R")) {
                count++;
            }
        }
        return count;
    }
}
