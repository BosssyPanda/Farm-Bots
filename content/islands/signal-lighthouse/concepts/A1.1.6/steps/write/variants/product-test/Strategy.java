public class Strategy {
    public int cyclesPipelined(int instructions, int stages) {
        int cycles = stages;
        for (int i = 1; i < instructions; i++) {
            cycles++;
        }
        return cycles;
    }

    // Each core has its own pipeline. The busiest core decides when all are done.
    public int cyclesOnCores(int instructions, int stages, int cores) {
        int busiest = instructions / cores;
        //<edit>
        if (busiest * cores < instructions) {
            busiest++;
        }
        //</edit>
        return cyclesPipelined(busiest, stages);
    }
}
