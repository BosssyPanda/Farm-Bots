public class Strategy {
    // Return number (0 to 255) in binary with no leading zeros: toBinary(10) is "1010".
    // 1st, write the loop below: while rest is above 0, put the last bit (rest % 2) in front of bits, then divide rest by 2.
    public String toBinary(int number) {
        if (number == 0) {
            return "0";
        }
        String bits = "";
        int rest = number;
        // WRITE THE WHILE LOOP HERE (4 lines), the same shape as the loop in toHex below.
        
        return bits;
    }

    // Return the number that bits holds (1 to 8 digits, each 0 or 1): fromBinary("00010000") is 16.
    // 2nd, write the for loop below: for each character, read its digit, then do total = total * 2 + digit.
    public int fromBinary(String bits) {
        int total = 0;
        // WRITE THE FOR LOOP HERE (4 lines), the same shape as the loop in fromHex below.
        
        return total;
    }

    // These 2 methods are finished: read them, they are the pattern for the 2 above.
    // Return number (0 to 65535) in hex with capital letters and no leading zeros: toHex(171) is "AB".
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
