public class Strategy {
    public int[] reversed(int[] crates) {
        int[] stack = new int[crates.length];
        int size = 0;
        for (int i = 0; i < crates.length; i++) {
            stack[size] = crates[i];
            size = size + 1;
        }
        int[] out = new int[size];
        for (int i = 0; i < out.length; i++) {
            size = ________;
            out[i] = stack[________];
        }
        return out;
    }
}
