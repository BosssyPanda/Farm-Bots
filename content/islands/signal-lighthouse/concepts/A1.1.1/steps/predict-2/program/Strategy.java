public class Strategy {
    // The ALU adds for operation 0 and multiplies for operation 1.
    public int runSteps(int[] operations, int[] values) {
        int ac = 1;
        for (int pc = 0; pc < operations.length; pc++) {
            ac = alu(operations[pc], ac, values[pc]);
        }
        return ac;
    }

    public int alu(int operation, int a, int b) {
        if (operation == 0) { return a + b; }
        return a * b;
    }
}
