public class Strategy {
    // A GPU brightens 1 pixel on each core in every round, all cores at the same time.
    // countRounds counts the rounds a picture needs.
    public int countRounds(int pixels, int cores) {
        int left = pixels;
        int rounds = 0;
        while (left > 0) {
            left = left - cores;
            rounds++;
        }
        return rounds;
    }
}
