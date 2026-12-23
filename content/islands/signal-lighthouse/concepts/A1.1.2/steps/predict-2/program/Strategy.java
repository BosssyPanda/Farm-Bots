public class Strategy {
    public int countRounds(int pixels, int cores, int perCore) {
        int left = pixels;
        int rounds = 0;
        while (left > 0) {
            left = left - cores * perCore;
            rounds++;
        }
        return rounds;
    }
}
