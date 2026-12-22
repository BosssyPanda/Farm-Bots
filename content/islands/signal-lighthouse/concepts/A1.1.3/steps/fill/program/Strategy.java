public class Strategy {
    // A CPU has 2 fast cores: 1 tick per step. A GPU has 8 slow cores: 3 ticks per step.
    // saved is how many ticks the GPU saves. A negative number means it loses.
    public int saved(int items, int steps) {
        int cpu = rounds(items, ________) * steps * ________;
        int gpu = rounds(items, 8) * steps * ________;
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
