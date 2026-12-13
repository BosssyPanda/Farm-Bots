public class Strategy {
    public String compress(String row) {
        StringBuilder packed = new StringBuilder();
        int count = 0;
        for (int i = 0; i < row.length(); i++) {
            count++;
            if (i == row.length() - 1 || row.charAt(i + 1) != row.charAt(i)) {
                packed.append(count);
                packed.append(row.charAt(i));
                count = 0;
            }
        }
        return packed.toString();
    }

    public String expand(String packed) {
        StringBuilder row = new StringBuilder();
        int count = 0;
        for (int i = 0; i < packed.length(); i++) {
            char c = packed.charAt(i);
            if (c >= '0' && c <= '9') {
                count = count * 10 + (c - '0');
            } else {
                for (int k = 0; k < count; k++) {
                    row.append(c);
                }
                count = 0;
            }
        }
        return row.toString();
    }
}
