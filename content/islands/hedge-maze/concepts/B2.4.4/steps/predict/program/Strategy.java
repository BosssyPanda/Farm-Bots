// countCalls(2) is 1 + countCalls(1) + countCalls(0), which is 3.
// Costs of recursion:
// 1. Each waiting call takes memory on the call stack.
// 2. Repeated work: the same small piece can be solved again and again.
// 3. It is harder to trace by eye than a loop.
public class Strategy {
    public int countCalls(int n) {
        if (n <= 1) {
            return 1;
        }
        return 1 + countCalls(n - 1) + countCalls(n - 2);
    }
}
