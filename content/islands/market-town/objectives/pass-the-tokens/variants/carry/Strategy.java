public class Strategy {
    public void passTokens(int[] tokens) {
        int carry = tokens[tokens.length - 1];
        for (int i = 0; i < tokens.length; i++) {
            int held = tokens[i];
            tokens[i] = carry;
            carry = held;
        }
    }
}
