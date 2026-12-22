public class Strategy {
    // stack holds the crates and size counts them.
    // peek returns the top crate, or -1 when the stack is empty.
    public int peek(int[] stack, int size) {
        if (size == 0) {
            return -1;
        }
        return stack[size - /*<edit>*/0/*</edit>*/];
    }
}
