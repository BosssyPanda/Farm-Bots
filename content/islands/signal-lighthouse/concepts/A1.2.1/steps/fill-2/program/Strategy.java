public class Strategy {
    public int fromBase(String text) {
        int total = ________;
        for (int i = 0; i < ________; i++) {
            int digit = text.charAt(i) - '0';
            total = total * ________ + digit;
        }
        return total;
    }
}
