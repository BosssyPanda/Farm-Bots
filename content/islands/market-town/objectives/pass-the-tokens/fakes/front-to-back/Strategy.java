public class Strategy {
    public void passTokens(int[] tokens) {
        int last = tokens[tokens.length - 1];
        for (int i = 1; i < tokens.length; i++) {
            tokens[i] = tokens[i - 1];
        }
        tokens[0] = last;
    }
}
