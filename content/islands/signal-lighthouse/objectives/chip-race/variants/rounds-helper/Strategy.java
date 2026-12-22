public class Strategy {
    public int cpuTicks(int items, int steps) {
        return rounds(items, 4) * steps;
    }

    public int gpuTicks(int items, int steps) {
        return rounds(items, 16) * steps * 3;
    }

    public String faster(int items, int steps) {
        if (cpuTicks(items, steps) <= gpuTicks(items, steps)) {
            return "CPU";
        }
        return "GPU";
    }

    public int teamTicks(int items, int steps, int cpuItems) {
        int slowest = cpuTicks(cpuItems, steps);
        if (gpuTicks(items - cpuItems, steps) > slowest) {
            slowest = gpuTicks(items - cpuItems, steps);
        }
        return slowest;
    }

    private int rounds(int items, int cores) {
        int count = items / cores;
        if (items % cores > 0) {
            count++;
        }
        return count;
    }
}
