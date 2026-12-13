public class Strategy {
    public String toBinary(int number) {
        if (number == 0) {
            return "0";
        }
        String bits = "";
        int rest = number;
        while (rest > 0) {
            bits = (rest % 2) + bits;
            rest = rest / 2;
        }
        return bits;
    }

    public int fromBinary(String bits) {
        int total = 0;
        for (int i = 0; i < bits.length(); i++) {
            int digit = bits.charAt(i) - '0';
            total = total * 2 + digit;
        }
        return total;
    }

    public String toHex(int number) {
        if (number == 0) {
            return "0";
        }
        String digits = "0123456789ABCDEF";
        String hex = "";
        int rest = number;
        while (rest > 0) {
            hex = digits.charAt(rest % 16) + hex;
            rest = rest / 16;
        }
        return hex;
    }

    public int fromHex(String hex) {
        String digits = "0123456789ABCDEF";
        int total = 0;
        for (int i = 0; i < hex.length(); i++) {
            int digit = digits.indexOf(hex.charAt(i));
            total = total * 16 + digit;
        }
        return total;
    }
}
