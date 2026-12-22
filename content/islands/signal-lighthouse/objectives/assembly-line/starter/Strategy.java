public class Strategy {
    // Each stage takes 1 cycle. Without a pipeline an instruction starts only after the one
    // before has left every stage. 8 instructions and 4 stages return 32.
    public int cyclesWithout(int instructions, int stages) {
        return 0;
    }

    // With a pipeline each cycle moves every instruction 1 stage on.
    // 8 instructions and 4 stages return 11.
    public int cyclesPipelined(int instructions, int stages) {
        return 0;
    }

    // The instructions are shared out as evenly as possible, and each core has its own pipeline.
    // Return the cycles until the last core is done. 8 instructions, 4 stages and 2 cores return 7.
    public int cyclesOnCores(int instructions, int stages, int cores) {
        return 0;
    }
}
