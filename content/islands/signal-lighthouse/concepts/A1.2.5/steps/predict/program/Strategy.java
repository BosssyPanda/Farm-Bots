public class Strategy {
    // Codes: 0 AND, 1 OR, 2 NOT. A NOT gate reads only in1.
    public boolean gate(int code, boolean x, boolean y) {
        if (code == 0) {
            return x && y;
        }
        if (code == 1) {
            return x || y;
        }
        return !x;
    }
    public int wiresOn() {
        int[][] wiring = {{0, 0, 1}, {2, 2, 0}, {1, 3, 1}};
        boolean[] wire = {true, false, false, false, false};
        int on = 0;
        for (int i = 0; i < wiring.length; i++) {
            wire[2 + i] = gate(wiring[i][0], wire[wiring[i][1]], wire[wiring[i][2]]);
            if (wire[2 + i]) {
                on = on + 1;
            }
        }
        return on;
    }
}
