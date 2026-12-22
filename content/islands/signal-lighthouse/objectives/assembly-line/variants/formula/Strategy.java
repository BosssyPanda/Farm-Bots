public class Strategy {
    public int cyclesWithout(int instructions, int stages) {
        return instructions * stages;
    }

    public int cyclesPipelined(int instructions, int stages) {
        return stages + instructions - 1;
    }

    public int cyclesOnCores(int instructions, int stages, int cores) {
        int busiest = 0;
        for (int left = instructions; left > 0; left = left - cores) {
            busiest++;
        }
        return cyclesPipelined(busiest, stages);
    }
}
