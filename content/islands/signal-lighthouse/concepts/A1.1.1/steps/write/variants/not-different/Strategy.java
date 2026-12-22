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
        if (a - b == 0) {
            answer = 1;
        }
        //</edit>
        return answer;
    }
}
