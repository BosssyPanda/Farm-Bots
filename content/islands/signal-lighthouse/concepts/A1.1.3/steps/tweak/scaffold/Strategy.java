public class Strategy {
    // saved returns the ticks a GPU saves. The CPU has 2 cores, the GPU has 8 cores.
    // A CPU needs 1 tick per step, a GPU needs 3.
    public int saved(int items, int steps) {
        int cpu = rounds(items, 2) * steps * 1;
        int gpu = rounds(items, /*<edit>*/2/*</edit>*/) * steps * 3;
        return cpu - gpu;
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
