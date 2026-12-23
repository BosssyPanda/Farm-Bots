public class Strategy {
    // memory holds the program in cells 0 to 3 and data in cells 4 to 7. pc and ac start at 0.
    // An instruction has opcode = ir / 10 and address = ir % 10. Opcode 0 stops, 1 loads ac from
    // the address, 2 adds the value at the address to ac and 3 stores ac at the address.
    // Return the memory after the program stops. {14, 25, 36, 0, 4, 3, 0, 0} gives {14, 25, 36, 0, 4, 3, 7, 0}.
    public int[] runMemory(int[] memory) {
        int[] cells = memory.clone();
        int pc = 0;
        int ac = 0;
        while (cells[pc] != 0) {
            int ir = cells[pc];
            pc++;
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == 1) {
                ac = cells[address];
            } else if (opcode == 2) {
                ac = ac + cells[address];
            } else {
                cells[address] = ac;
            }
        }
        return cells;
    }

    // Return how many cycles ran. The cycle that fetches the 0 counts. The example returns 4.
    public int cycles(int[] memory) {
        int pc = 0;
        int count = 0;
        while (memory[pc] != 0) {
            pc++;
            count++;
        }
        return count + 1;
    }

    // Return the value of ac after each instruction that ran, in order. HALT is not in the list.
    // The example returns {4, 7, 7}.
    public int[] acTrace(int[] memory) {
        int[] cells = memory.clone();
        int[] trace = new int[cycles(memory) - 1];
        int pc = 0;
        int ac = 0;
        while (cells[pc] != 0) {
            int ir = cells[pc];
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == 1) {
                ac = cells[address];
            } else if (opcode == 2) {
                ac = ac + cells[address];
            } else {
                cells[address] = ac;
            }
            trace[pc] = ac;
            pc++;
        }
        return trace;
    }
}
