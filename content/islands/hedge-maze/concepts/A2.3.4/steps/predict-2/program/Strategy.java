public class Strategy {
    public int lostDestinations(int[] linkOf, int[] up) {
        int lost = 0;
        for (int d = 0; d < linkOf.length; d++) {
            if (up[linkOf[d]] == 0) {
                lost++;
            }
        }
        return lost;
    }
}
