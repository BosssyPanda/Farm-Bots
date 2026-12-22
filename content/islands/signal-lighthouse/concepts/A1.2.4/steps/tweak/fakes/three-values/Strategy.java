public class Strategy {
    public String table() {
        String column = "";
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                for (int c = 0; c <= /*<edit>*/2/*</edit>*/; c++) {
                    boolean middle = a == 1 || b == 1;
                    boolean out = middle && c == 1;
                    if (out) {
                        column = column + "1";
                    } else {
                        column = column + "0";
                    }
                }
            }
        }
        return column;
    }
}
