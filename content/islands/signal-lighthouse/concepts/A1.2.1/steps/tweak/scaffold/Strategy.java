public class Strategy {
    // indexOf finds where a character sits in digits: "0123456789ABCDEF".indexOf('B') is 11.
    public int hexValue(String hex) {
        String digits = "0123456789ABCDEF";
        return digits.indexOf(hex.charAt(/*<edit>*/0/*</edit>*/));
    }
}
