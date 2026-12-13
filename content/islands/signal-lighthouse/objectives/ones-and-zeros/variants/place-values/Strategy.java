public class Strategy {
    // Return number (0 to 255) in binary with no leading zeros: toBinary(10) is "1010".
    // toBinary(0) is "0".
    public String toBinary(int number) {
        String bits = "";
        int rest = number;
        int place = 128;
        while (place >= 1) {
            if (rest >= place) {
                bits = bits + "1";
                rest = rest - place;
            } else if (bits.length() > 0) {
                bits = bits + "0";
            }
            place = place / 2;
        }
        if (bits.length() == 0) {
            return "0";
        }
        return bits;
    }

    // Return the number that bits holds (1 to 8 digits, each 0 or 1): fromBinary("00010000") is 16.
    public int fromBinary(String bits) {
        int total = 0;
        int place = 1;
        for (int i = bits.length() - 1; i >= 0; i--) {
            if (bits.charAt(i) == '1') {
                total = total + place;
            }
            place = place * 2;
        }
        return total;
    }

    // Return number (0 to 65535) in hex with capital letters and no leading zeros: toHex(171) is "AB".
    // toHex(0) is "0".
    public String toHex(int number) {
        if (number == 0) {
            return "0";
        }
        String hex = "";
        int rest = number;
        while (rest > 0) {
            int digit = rest % 16;
            if (digit < 10) {
                hex = (char) ('0' + digit) + hex;
            } else {
                hex = (char) ('A' + digit - 10) + hex;
            }
            rest = rest / 16;
        }
        return hex;
    }

    // Return the number that hex holds (1 to 4 characters from 0-9 and A-F): fromHex("0A") is 10.
    public int fromHex(String hex) {
        int total = 0;
        for (int i = 0; i < hex.length(); i++) {
            char c = hex.charAt(i);
            int digit = c - '0';
            if (c >= 'A') {
                digit = c - 'A' + 10;
            }
            total = total * 16 + digit;
        }
        return total;
    }
}
