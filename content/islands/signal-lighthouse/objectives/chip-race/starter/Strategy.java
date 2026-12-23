public class Strategy {
    // The CPU has 4 cores and needs 1 tick per step. Each core takes 1 item per round.
    // Return the ticks of the whole job. 20 items with 5 steps return 25.
    public int cpuTicks(int items, int steps) {
        return 0;
    }

    // The GPU has 16 cores and needs 3 ticks per step. 20 items with 5 steps return 30.
    public int gpuTicks(int items, int steps) {
        return 0;
    }

    // Return "CPU" or "GPU": the chip that needs fewer ticks. A tie returns "CPU". 20 items with 5 steps return "CPU".
    public String faster(int items, int steps) {
        return "CPU";
    }

    // The CPU takes cpuItems items and the GPU takes the rest, at the same time.
    // Return the ticks until the slower chip ends. teamTicks(20, 5, 8) returns 15.
    public int teamTicks(int items, int steps, int cpuItems) {
        return 0;
    }
}
