public class Strategy {
    // Opcode 3 jumps to its address. Every other opcode moves on to the next cell.
    public int pcAfter(int[] memory, int cycles) {
        int pc = 0;
        for (int n = 0; n < cycles; n++) {
            if (memory[pc] / 10 == 3) {
                pc = memory[pc] % 10;
            } else {
                pc++;
            }
        }
        return pc;
    }
}
