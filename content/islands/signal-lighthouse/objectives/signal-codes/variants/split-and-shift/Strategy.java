public class Strategy {
    // Return each character's code as 8 binary digits, joined by single spaces.
    // encode("Hi") is "01001000 01101001". An empty word gives "".
    public String encode(String word) {
        String result = "";
        for (int i = 0; i < word.length(); i++) {
            int code = word.charAt(i);
            char[] digits = new char[8];
            for (int d = 7; d >= 0; d--) {
                digits[d] = (char) ('0' + code % 2);
                code = code / 2;
            }
            if (i > 0) {
                result = result + " ";
            }
            for (int d = 0; d < 8; d++) {
                result = result + digits[d];
            }
        }
        return result;
    }

    // The reverse of encode: decode("01001000 01101001") is "Hi". An empty text gives "".
    public String decode(String bits) {
        if (bits.length() == 0) {
            return "";
        }
        String[] groups = bits.split(" ");
        String result = "";
        for (int g = 0; g < groups.length; g++) {
            int code = 0;
            for (int i = 0; i < groups[g].length(); i++) {
                code = code * 2 + (groups[g].charAt(i) - '0');
            }
            result = result + (char) code;
        }
        return result;
    }

    // Bytes needed for a picture: bits per pixel (the fewest bits that can count the colours),
    // times width times height, divided by 8 and rounded up. imageBytes(3, 3, 2) is 9 bits, so 2.
    public int imageBytes(int width, int height, int colours) {
        int bitsPerPixel = 1;
        int reach = 2;
        while (reach < colours) {
            reach = reach * 2;
            bitsPerPixel++;
        }
        int totalBits = width * height * bitsPerPixel;
        int bytes = totalBits / 8;
        if (totalBits % 8 != 0) {
            bytes = bytes + 1;
        }
        return bytes;
    }
}
