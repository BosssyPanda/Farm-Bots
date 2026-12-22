public class Strategy {
    public String compress(String row) {
        StringBuilder packed = new StringBuilder();
        int count = 0;
        for (int i = 0; i < row.length(); i++) {
            count++;
            if (i == row.length() - 1 || row.charAt(i + 1) != row.charAt(i)) {
                //<edit>
                packed.append(row.charAt(i));
                packed.append(count);
                count = 0;
                //</edit>
            }
        }
        return packed.toString();
    }
}
