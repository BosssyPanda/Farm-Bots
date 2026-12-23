public class Strategy {
    // (int) turns a character into its code. (char) turns a code back into a character.
    public String shiftUp(String word, int step) {
        String result = "";
        for (int i = 0; i < word.length(); i++) {
            int code = (int) word.charAt(i);
            result = result + (char) (code + step);
        }
        return result;
    }
}
