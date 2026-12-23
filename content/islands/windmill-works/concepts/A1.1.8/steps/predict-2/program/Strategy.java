public class Strategy {
    public int runs(String row) {
        int count = 1;
        for (int i = 1; i < row.length(); i++) {
            if (row.charAt(i) != row.charAt(i - 1)) {
                count++;
            }
        }
        return count;
    }
}
