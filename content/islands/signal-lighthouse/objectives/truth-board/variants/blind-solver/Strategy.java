public class Strategy {
    private boolean gate(int code, boolean x, boolean y) {
        if (code == 0) {
            return x && y;
        }
        if (code == 1) {
            return x || y;
        }
        if (code == 2) {
            return !(x && y);
        }
        if (code == 3) {
            return !(x || y);
        }
        if (code == 4) {
            return (x || y) && !(x && y);
        }
        return x == y;
    }

    public int[] table(int first, int second) {
        int[] column = new int[8];
        for (int row = 0; row < 8; row++) {
            boolean a = row / 4 == 1;
            boolean b = row / 2 % 2 == 1;
            boolean c = row % 2 == 1;
            boolean out = gate(second, gate(first, a, b), c);
            if (out) {
                column[row] = 1;
            }
        }
        return column;
    }

    public boolean same(int first, int second, int third, int fourth) {
        int[] one = table(first, second);
        int[] two = table(third, fourth);
        for (int i = 0; i < 8; i++) {
            if (one[i] != two[i]) {
                return false;
            }
        }
        return true;
    }
}
