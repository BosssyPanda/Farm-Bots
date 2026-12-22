public class Strategy {
    // In a pipeline each cycle moves every instruction 1 stage on.
    // The first instruction needs every stage. Each later one ends 1 cycle later.
    public int cyclesPipelined(int instructions, int stages) {
        int cycles = ________;
        for (int i = 1; i < ________; i++) {
            cycles = cycles + ________;
        }
        return cycles;
    }
}
