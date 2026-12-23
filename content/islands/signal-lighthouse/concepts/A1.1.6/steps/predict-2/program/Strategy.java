public class Strategy {
    // Without a pipeline each instruction needs all its stages.
    public int cyclesSaved(int instructions, int stages) {
        int plain = instructions * stages;
        int piped = stages;
        for (int i = 1; i < instructions; i++) {
            piped = piped + 1;
        }
        return plain - piped;
    }
}
