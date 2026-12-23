public class Strategy {
    public int firstAt(String text, String word) {
        int n = word.length();
        for (int i = 0; i + n <= text.length(); i++) {
            if (text.substring(i, i + n).equalsIgnoreCase(word)) {
                return i;
            }
        }
        return -1;
    }
}
