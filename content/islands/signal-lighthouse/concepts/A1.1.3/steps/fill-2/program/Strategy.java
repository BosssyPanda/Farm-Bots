public class Strategy {
    public boolean gpuWins(int items, int steps) {
        int cpu = rounds(items, 4) * steps * 2;
        int gpu = rounds(items, ________) * steps * ________;
        return gpu ________ cpu;
    }

    public int rounds(int items, int cores) {
        int count = 0;
        for (int left = items; left > 0; left = left - cores) {
            count++;
        }
        return count;
    }
}
