public class Strategy {
    public int countLetter(String name, String letter) {
        char wanted = letter.charAt(0);
        int count = 0;
        for (int i = 0; i < name.length(); i++) {
            if (name.charAt(i) == wanted) {
                count++;
            }
        }
        return count;
    }
}
