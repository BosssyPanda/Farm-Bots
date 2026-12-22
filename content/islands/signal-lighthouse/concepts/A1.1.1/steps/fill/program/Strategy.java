public class Strategy {
    // The control unit loops over the instructions. The ALU gets ac and a value.
    // The result goes back into ac, the accumulator.
    public int runProgram(int[] operations, int[] values) {
        int ac = 0;
        for (int pc = 0; pc < ________; pc++) {
            ac = alu(operations[pc], ________, values[pc]);
        }
        return ________;
    }

    // The ALU does the sum. Operation 0 adds and operation 1 subtracts.
    public int alu(int operation, int a, int b) {
        if (operation == 0) {
            return a + b;
        }
        return a - b;
    }
}
