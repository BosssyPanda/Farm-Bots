public class Strategy {
    // 1 hex digit stands for 4 bits, so hex is a short way to write bits.
    public String toHex(int number) {
        String digits = "0123456789ABCDEF";
        String hex = "";
        int rest = number;
        while (rest > ________) {
            hex = digits.charAt(rest % ________) + hex;
            rest = rest / ________;
        }
        return hex;
    }
}
