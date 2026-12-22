public class Strategy {
    // runProgram returns the result. Operation 0 adds a value, 1 subtracts it.
    // ac, the accumulator, must be empty before the first instruction.
    public int runProgram(int[] operations, int[] values) {
        int ac = /*<edit>*/1/*</edit>*/;
        for (int pc = 0; pc < operations.length; pc++) {
            if (operations[pc] == 0) {
                ac = ac + values[pc];
            } else {
                ac = ac - values[pc];
            }
        }
        return ac;
    }
}
