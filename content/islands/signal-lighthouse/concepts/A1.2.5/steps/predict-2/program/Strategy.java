public class Strategy {
    public int readers() {
        int[][] wiring = {{0, 0, 1}, {2, 2, 3}, {1, 3, 1}, {0, 3, 4}};
        int count = 0;
        for (int i = 0; i < wiring.length; i++) {
            if (wiring[i][1] == 3) { count++; }
            if (wiring[i][0] != 2 && wiring[i][2] == 3) { count++; }
        }
        return count;
    }
}
