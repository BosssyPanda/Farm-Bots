public class Strategy {
    // A CPU has 2 fast cores: 1 tick per step. A GPU has 8 slow cores: 3 ticks per step.
    public String faster(int items, int steps) {
        int cpu = rounds(items, 2) * steps * 1;
        int gpu = rounds(items, 8) * steps * 3;
        String winner = "CPU";
        //<edit>
        // Set winner to "GPU" when the GPU needs fewer ticks than the CPU.
        //</edit>
        return winner;
    }

    // rounds counts how many rounds the cores need. Each core takes 1 item.
    public int rounds(int items, int cores) {
        int count = 0;
        for (int left = items; left > 0; left = left - cores) {
            count++;
        }
        return count;
    }
}
