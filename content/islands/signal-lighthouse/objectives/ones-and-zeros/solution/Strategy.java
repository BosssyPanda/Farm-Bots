public class Strategy {
    // Return number (0 to 255) in binary with no leading zeros: toBinary(10) is "1010".
    // toBinary(0) is "0".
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

    // Return the number that bits holds (1 to 8 digits, each 0 or 1): fromBinary("00010000") is 16.
    public int fromBinary(String bits) {
        int total = 0;
        for (int i = 0; i < bits.length(); i++) {
            int digit = bits.charAt(i) - '0';
            total = total * 2 + digit;
        }
        return total;
    }

    // Return number (0 to 65535) in hex with capital letters and no leading zeros: toHex(171) is "AB".
    // toHex(0) is "0".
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

    // Return the number that hex holds (1 to 4 characters from 0-9 and A-F): fromHex("0A") is 10.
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
