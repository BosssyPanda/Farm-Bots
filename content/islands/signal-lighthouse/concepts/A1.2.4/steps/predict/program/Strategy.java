public class Strategy {
    public String table() {
        String column = "";
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                for (int c = 0; c <= 1; c++) {
                    boolean middle = gate(1, a == 1, b == 1);
                    boolean out = gate(0, middle, c == 1);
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
    private boolean gate(int code, boolean x, boolean y) {
        if (code == 0) {
            return x && y;
        }
        return x || y;
    }
}
