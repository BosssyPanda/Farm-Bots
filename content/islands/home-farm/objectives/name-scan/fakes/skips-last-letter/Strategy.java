public class Strategy {
    public int countLetter(String name, String letter) {
        int count = 0;
        for (int i = 0; i < name.length() - 1; i++) {
            if (name.substring(i, i + 1).equals(letter)) {
                count++;
            }
        }
        return count;
    }
}
