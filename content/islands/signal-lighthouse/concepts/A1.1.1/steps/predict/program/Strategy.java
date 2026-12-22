public class Strategy {
    // runProgram is the control unit: it sends each operation and value to the ALU.
    // ac, the accumulator, keeps the result of the last step.
    public int runProgram(int[] operations, int[] values) {
        int ac = 0;
        for (int pc = 0; pc < operations.length; pc++) {
            ac = alu(operations[pc], ac, values[pc]);
        }
        return ac;
    }

    // The ALU does the sum. Operation 0 adds and operation 1 subtracts.
    public int alu(int operation, int a, int b) {
        if (operation == 0) {
            return a + b;
        }
        return a - b;
    }
}
