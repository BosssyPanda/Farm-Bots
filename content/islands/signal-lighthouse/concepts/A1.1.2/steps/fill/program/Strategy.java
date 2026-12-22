public class Strategy {
    // A GPU brightens 1 pixel on each core in every round.
    // countRounds counts the rounds until no pixel is left.
    public int countRounds(int pixels, int cores) {
        int left = pixels;
        int rounds = 0;
        while (left > ________) {
            left = left - ________;
            rounds = rounds + ________;
        }
        return rounds;
    }
}
