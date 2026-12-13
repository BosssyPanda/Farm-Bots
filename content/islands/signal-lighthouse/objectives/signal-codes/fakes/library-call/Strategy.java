public class Strategy {
    // Lets the library write and read the binary digits instead of using place values.
    public String encode(String word) {
        String result = "";
        for (int i = 0; i < word.length(); i++) {
            String bits = Integer.toBinaryString((int) word.charAt(i));
            while (bits.length() < 8) {
                bits = "0" + bits;
            }
            if (i > 0) {
                result = result + " ";
            }
            result = result + bits;
        }
        return result;
    }

    public String decode(String bits) {
        String result = "";
        int start = 0;
        while (start < bits.length()) {
            result = result + (char) Integer.parseInt(bits.substring(start, start + 8), 2);
            start = start + 9;
        }
        return result;
    }

    public int imageBytes(int width, int height, int colours) {
        int bits = 1;
        int reach = 2;
        while (reach < colours) {
            reach = reach * 2;
            bits = bits + 1;
        }
        return (width * height * bits + 7) / 8;
    }
}
