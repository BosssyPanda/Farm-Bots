public class Strategy {
    // Operation 2 adds the value that is read from memory.
    public int execute(int[] memory, int ir, int ac) {
        int opcode = ir / ________;
        int address = ir % ________;
        if (opcode == 2) {
            return ac + memory[________];
        }
        return ac;
    }
}
