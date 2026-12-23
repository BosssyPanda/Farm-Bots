public class Strategy {
    // memory holds the program in cells 0 to 3 and data in cells 4 to 7. pc and ac start at 0.
    // An instruction has opcode = ir / 10 and address = ir % 10. Opcode 0 stops, 1 loads ac from
    // the address, 2 adds the value at the address to ac and 3 stores ac at the address.
    // Return the memory after the program stops. {14, 25, 36, 0, 4, 3, 0, 0} gives {14, 25, 36, 0, 4, 3, 7, 0}.
    // Finished for you: the cycle. memory.clone() makes a copy of the list, so the farm's own memory is not changed.
    public int[] runMemory(int[] memory) {
        int[] cells = memory.clone();
        int pc = 0;
        int ac = 0;
        while (cells[pc] != 0) {
            int ir = cells[pc];
            pc++;
            ac = execute(cells, ir, ac);
        }
        return cells;
    }

    // Finished for you. Return how many cycles ran. The cycle that fetches the 0 counts. The example returns 4.
    public int cycles(int[] memory) {
        int pc = 0;
        int count = 0;
        while (memory[pc] != 0) {
            pc++;
            count++;
        }
        return count + 1;
    }

    // Finished for you. Return the value of ac after each instruction that ran, in order. HALT is not in the list.
    // The example returns {4, 7, 7}.
    public int[] acTrace(int[] memory) {
        int[] cells = memory.clone();
        int[] trace = new int[cycles(memory) - 1];
        int pc = 0;
        int ac = 0;
        while (cells[pc] != 0) {
            int ir = cells[pc];
            ac = execute(cells, ir, ac);
            trace[pc] = ac;
            pc++;
        }
        return trace;
    }

    // YOURS: decode and execute 1 instruction ir. Return the new value of ac.
    // Write 9 lines in the middle, in this order:
    // 1. opcode = the tens digit of ir. 2. address = the units digit of ir.
    // 3. If opcode is 1, ac becomes the value in cells at address.
    // 4. Else if opcode is 2, ac becomes ac plus the value in cells at address.
    // 5. Else (opcode 3), put ac into cells at address.
    private int execute(int[] cells, int ir, int ac) {
        // WRITE THE 9 LINES HERE
        
        return ac;
    }
}
