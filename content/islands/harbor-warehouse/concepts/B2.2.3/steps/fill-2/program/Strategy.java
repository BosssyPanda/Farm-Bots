public class Strategy {
    public int stored(int[] crates) {
        int[] stack = new int[3];
        int size = 0;
        for (int i = 0; i < crates.length; i++) {
            if (size ________ stack.length) {
                stack[size] = crates[i];
                size = ________;
            }
        }
        return size;
    }
}
