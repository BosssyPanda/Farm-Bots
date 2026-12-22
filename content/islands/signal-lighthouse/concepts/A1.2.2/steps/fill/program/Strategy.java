public class Strategy {
    public String decode(String bits) {
        String result = "";
        int start = 0;
        while (start < bits.length()) {
            int code = 0;
            for (int i = start; i < start + ________; i++) {
                code = code * ________ + (bits.charAt(i) - '0');
            }
            result = result + ________ code;
            start = start + 9;
        }
        return result;
    }
}
