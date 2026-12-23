public class Strategy {
    public int lastRun(String row) {
        int length = 1;
        int i = row.length() - 1;
        while (i ________ 0 && row.charAt(i) ________ row.charAt(i - 1)) {
            length++;
            i--;
        }
        return length;
    }
}
