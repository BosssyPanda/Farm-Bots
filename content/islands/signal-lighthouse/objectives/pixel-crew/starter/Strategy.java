public class Strategy {
    // Return how many rounds the GPU needs. Each core brightens 1 pixel in a round.
    // 10 pixels and 4 cores return 3.
    public int countRounds(int pixels, int cores) {
        return 0;
    }

    // Return how many cores work in the given round. Rounds are counted from 1.
    // A round after the last one returns 0. 10 pixels, 4 cores, round 3 returns 2.
    public int busyCores(int pixels, int cores, int round) {
        return 0;
    }

    // Return a new list: each entry is the matching pixel plus amount.
    // brighten({2, 5}, 3) returns {5, 8}.
    public int[] brighten(int[] pixels, int amount) {
        return new int[pixels.length];
    }
}
