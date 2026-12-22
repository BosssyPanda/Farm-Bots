public class Strategy {
    // A strong password has at least 8 characters, a digit, a capital and a small letter.
    // Each kind of char gets its own flag. A flag starts false and turns true when the loop sees that kind.
    public boolean strongPassword(String password) {
        if (password.length() < 8) {
            return false;
        }
        boolean hasDigit = false;
        boolean hasCapital = false;
        boolean hasSmall = false;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (c >= '0' && c <= '9') {
                hasDigit = true;
            }
            if (c >= 'A' && c <= 'Z') {
                hasCapital = true;
            }
            //<edit>
            // Write the if block for a small letter here: 3 lines at most.
            //</edit>
        }
        return hasDigit && hasCapital && hasSmall;
    }
}
