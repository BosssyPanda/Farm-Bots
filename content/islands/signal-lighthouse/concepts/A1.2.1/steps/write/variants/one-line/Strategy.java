public class Strategy {
    public int fromHex(String hex) {
        String digits = "0123456789ABCDEF";
        int total = 0;
        for (int i = 0; i < hex.length(); i++) {
            //<edit>
            total = total * 16 + digits.indexOf(hex.charAt(i));
            //</edit>
        }
        return total;
    }
}
