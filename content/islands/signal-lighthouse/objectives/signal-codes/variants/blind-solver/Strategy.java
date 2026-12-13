public class Strategy {
    public String encode(String word) {
        String result = "";
        for (int i = 0; i < word.length(); i++) {
            int code = word.charAt(i);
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
        while (start + 8 <= bits.length()) {
            int code = 0;
            for (int j = 0; j < 8; j++) {
                int digit = bits.charAt(start + j) - '0';
                code = code * 2 + digit;
            }
            result = result + (char) code;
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
        int totalBits = width * height * bits;
        return (totalBits + 7) / 8;
    }
}
