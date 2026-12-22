public class Strategy {
    public int fromHex(String hex) {
        String digits = "0123456789ABCDEF";
        int total = 0;
        for (int i = 0; i < hex.length(); i++) {
            //<edit>
            int digit = digits.indexOf(hex.charAt(i));
            total = total * 16 + digit;
            //</edit>
        }
        return total;
    }
}
