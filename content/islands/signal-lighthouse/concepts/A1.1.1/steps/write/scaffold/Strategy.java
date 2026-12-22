public class Strategy {
    // The ALU does arithmetic (operations 0 and 1) and logic (operation 2).
    public int alu(int operation, int a, int b) {
        if (operation == 0) {
            return a + b;
        }
        if (operation == 1) {
            return a - b;
        }
        int answer = 0;
        //<edit>
        // Operation 2 is a logic test: set answer to 1 when a equals b.
        //</edit>
        return answer;
    }
}
