public class Strategy {
    public void passTokens(int[] tokens) {
        for (int i = tokens.length - 1; i > 0; i--) {
            tokens[i] = tokens[i - 1];
        }
    }
}
