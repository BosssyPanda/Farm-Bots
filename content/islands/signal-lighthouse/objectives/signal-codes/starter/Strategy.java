public class Strategy {
    // Return each character's code as 8 binary digits, joined by single spaces.
    // encode("Hi") is "01001000 01101001". An empty word gives "".
    // Write 1 for loop, 7 lines: for each character, get its code with (int),
    // put a space before every code except the first, then add bitsOf(code) to result.
    public String encode(String word) {
        String result = "";
        // WRITE THE FOR LOOP HERE (7 lines)
        
        return result;
    }

    // Finished for you: the 8 binary digits of 1 code, as in the step Take the Place Away. encode uses it.
    public String bitsOf(int code) {
        String bits = "";
        int place = 128;
        while (place >= 1) {
            if (code >= place) {
                bits = bits + "1";
                code = code - place;
            } else {
                bits = bits + "0";
            }
            place = place / 2;
        }
        return bits;
    }

    // Finished for you, as in the step Read Bits as Text. The reverse of encode: decode("01001000 01101001") is "Hi". An empty text gives "".
    public String decode(String bits) {
        String result = "";
        int start = 0;
        while (start < bits.length()) {
            int code = 0;
            for (int i = start; i < start + 8; i++) {
                code = code * 2 + (bits.charAt(i) - '0');
            }
            result = result + (char) code;
            start = start + 9;
        }
        return result;
    }

    // Finished for you, as in the step Round Up to Bytes. Bytes needed for a picture: bits per pixel (the fewest bits that can count the colours),
    // times width times height, divided by 8 and rounded up. imageBytes(3, 3, 2) is 9 bits, so 2.
    public int imageBytes(int width, int height, int colours) {
        int bits = 1;
        int reach = 2;
        while (reach < colours) {
            reach = reach * 2;
            bits = bits + 1;
        }
        int totalBits = width * height * bits;
        return (totalBits + 7) / 8;
    }
}
