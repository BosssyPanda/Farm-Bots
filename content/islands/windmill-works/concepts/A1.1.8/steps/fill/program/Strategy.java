public class Strategy {
    public String expand(String packed) {
        StringBuilder row = new StringBuilder();
        int count = 0;
        for (int i = 0; i < packed.length(); i++) {
            char c = packed.charAt(i);
            if (c >= '0' && c <= ________) {
                count = count * 10 + (c - '0');
            } else {
                for (int k = 0; k < count; k++) {
                    row.append(________);
                }
                count = ________;
            }
        }
        return row.toString();
    }
}
