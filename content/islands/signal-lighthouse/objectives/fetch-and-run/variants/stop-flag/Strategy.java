public class Strategy {
    public int[] runMemory(int[] memory) {
        int pc = 0;
        int ac = 0;
        boolean running = true;
        while (running) {
            int mar = pc;
            int mdr = memory[mar];
            int ir = mdr;
            pc++;
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == 0) {
                running = false;
            } else if (opcode == 1) {
                ac = memory[address];
            } else if (opcode == 2) {
                ac = ac + memory[address];
            } else {
                memory[address] = ac;
            }
        }
        return memory;
    }

    public int cycles(int[] memory) {
        int count = 1;
        for (int pc = 0; memory[pc] != 0; pc++) {
            count++;
        }
        return count;
    }

    public int[] acTrace(int[] memory) {
        int[] seen = new int[4];
        int count = 0;
        int ac = 0;
        for (int pc = 0; memory[pc] != 0; pc++) {
            int opcode = memory[pc] / 10;
            int address = memory[pc] % 10;
            if (opcode == 1) {
                ac = memory[address];
            } else if (opcode == 2) {
                ac = ac + memory[address];
            } else {
                memory[address] = ac;
            }
            seen[count] = ac;
            count++;
        }
        int[] trace = new int[count];
        for (int i = 0; i < count; i++) {
            trace[i] = seen[i];
        }
        return trace;
    }
}
