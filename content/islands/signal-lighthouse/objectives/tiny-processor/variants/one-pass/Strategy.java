public class Strategy {
    public int alu(int operation, int a, int b) {
        int answer = 0;
        if (operation == 0) {
            answer = a + b;
        } else if (operation == 1) {
            answer = a - b;
        } else if (operation == 2 && a == b) {
            answer = 1;
        } else if (operation == 3 && a > b) {
            answer = 1;
        }
        return answer;
    }

    public int runProgram(int[] operations, int[] values) {
        return registers(operations, values)[2];
    }

    public int[] registers(int[] operations, int[] values) {
        int pc = 0;
        int ir = 0;
        int ac = 0;
        while (pc < operations.length) {
            ir = operations[pc];
            ac = alu(ir, ac, values[pc]);
            pc++;
        }
        return new int[] {pc, ir, ac};
    }
}
