public class Strategy {
    // execute runs 1 decoded instruction and returns the new ac. Opcode 1 loads, 2 adds.
    public int execute(int[] memory, int opcode, int address, int ac) {
        int result = ac;
        if (opcode == 1) {
            result = memory[address];
        }
        //<edit>
        if (opcode == 2) {
            result = ac + memory[address];
        }
        //</edit>
        return result;
    }
}
