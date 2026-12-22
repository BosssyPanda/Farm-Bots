public class Strategy {
    public int fromBinary(String bits) {
        int total = 0;
        for (int i = 0; i < bits.length(); i++) {
            int bit = bits.charAt(i) - '0';
            total = total * 2 + bit;
        }
        return total;
    }
}
