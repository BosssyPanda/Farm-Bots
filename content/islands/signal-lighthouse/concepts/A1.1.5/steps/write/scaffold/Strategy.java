public class Strategy {
    // execute runs 1 decoded instruction and returns the new ac. Opcode 1 loads, 2 adds.
    public int execute(int[] memory, int opcode, int address, int ac) {
        int result = ac;
        if (opcode == 1) {
            result = memory[address];
        }
        //<edit>
        // If opcode is 2, set result to ac plus the value in memory at address.
        //</edit>
        return result;
    }
}
