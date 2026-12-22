public class Strategy {
    // cyclesWithout counts the cycles when there is no pipeline.
    // Each instruction passes through every stage before the next instruction starts.
    public int cyclesWithout(int instructions, int stages) {
        int cycles = 0;
        for (int i = 0; i < instructions; i++) {
            cycles = cycles + /*<edit>*/stages/*</edit>*/;
        }
        return cycles;
    }
}
