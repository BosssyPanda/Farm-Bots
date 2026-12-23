public class Strategy {
    // The cores work together: each takes 1 item in every round.
    public int ticksNeeded(int items, int steps, int cores, int ticks) {
        return rounds(items, cores) * steps * ticks;
    }

    public int rounds(int items, int cores) {
        int count = 0;
        for (int left = items; left > 0; left = left - cores) {
            count++;
        }
        return count;
    }
}
