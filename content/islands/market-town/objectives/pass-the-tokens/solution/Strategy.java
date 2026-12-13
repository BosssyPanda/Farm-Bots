public class Strategy {
    public void passTokens(int[] tokens) {
        int last = tokens[tokens.length - 1];
        for (int i = tokens.length - 1; i > 0; i--) {
            tokens[i] = tokens[i - 1];
        }
        tokens[0] = last;
    }
}
