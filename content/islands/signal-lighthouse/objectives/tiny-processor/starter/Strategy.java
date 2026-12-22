public class Strategy {
    // alu does 1 job on a and b. Operation 0 adds, 1 subtracts b from a, 2 returns 1 when a equals b, else 0,
    // and 3 returns 1 when a is greater than b, else 0. alu(2, 4, 4) returns 1.
    public int alu(int operation, int a, int b) {
        return 0;
    }

    // ac starts at 0. For each instruction, ac becomes alu(operations[pc], ac, values[pc]).
    // Return ac at the end. For operations {0, 0, 1, 2} and values {3, 4, 2, 5} it returns 1.
    public int runProgram(int[] operations, int[] values) {
        return 0;
    }

    // Run the same program and return {pc, ir, ac}: pc is the place of the next instruction,
    // ir is the operation that ran last and ac is the result. The example returns {4, 2, 1}.
    public int[] registers(int[] operations, int[] values) {
        return new int[3];
    }
}
