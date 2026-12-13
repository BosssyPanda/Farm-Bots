public class Strategy {
    public int countLetter(String name, String letter) {
        int count = 0;
        int at = name.indexOf(letter);
        while (at >= 0) {
            count++;
            at = name.indexOf(letter, at + 1);
        }
        return count;
    }
}
