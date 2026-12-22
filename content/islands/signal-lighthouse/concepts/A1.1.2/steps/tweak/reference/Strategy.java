public class Strategy {
    // countRounds returns the rounds a GPU needs. Each core brightens 1 pixel in a round.
    // All cores work at the same time.
    public int countRounds(int pixels, int cores) {
        int left = pixels;
        int rounds = 0;
        while (left > 0) {
            left = left - /*<edit>*/cores/*</edit>*/;
            rounds++;
        }
        return rounds;
    }
}
