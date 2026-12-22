public class Strategy {
    // Memory holds instructions and data. 16 means opcode 1 (LOAD) with address 6.
    // Opcode 2 adds the value at the address to ac. 0 stops. runMemory returns ac.
    public int runMemory(int[] memory) {
        int pc = 0;
        int ac = 0;
        while (memory[pc] != 0) {
            int ir = memory[pc];
            pc++;
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == 1) {
                ac = memory[address];
            } else {
                ac = ac + memory[address];
            }
        }
        return ac;
    }
}
