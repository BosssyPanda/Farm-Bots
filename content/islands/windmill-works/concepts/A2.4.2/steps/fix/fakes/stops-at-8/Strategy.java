public class Strategy {
    // Weak authentication: short or easy-to-guess passwords let an attacker log in as someone else.
    // A password is weak when it has fewer than 8 characters or has no digit.
    // charAt(i) gives the char at index i. A char sits in single quotes: '0' to '9' are the digits.
    // Finding 1 digit means the password is not weak, so the loop returns false.
    public boolean weakPassword(String password) {
        if (password.length() < 8) {
            return true;
        }
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (c >= '0' && c <= '8') {
                return false;
            }
        }
        return true;
    }
}
