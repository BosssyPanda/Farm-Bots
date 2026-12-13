public class Strategy {
    // Scan one character at a time, remembering whether the last character was a dash.
    public boolean injection(String input) {
        boolean lastWasDash = false;
        for (int i = 0; i < input.length(); i++) {
            char c = input.charAt(i);
            if (c == '\'' || c == ';') {
                return true;
            }
            if (c == '-') {
                if (lastWasDash) {
                    return true;
                }
                lastWasDash = true;
            } else {
                lastWasDash = false;
            }
        }
        return false;
    }

    // Compare 7 characters at each start position, ignoring case.
    public boolean script(String input) {
        for (int i = 0; i + 7 <= input.length(); i++) {
            if (input.regionMatches(true, i, "<script", 0, 7)) {
                return true;
            }
        }
        return false;
    }

    // Too short is weak; so is a password with no digit.
    public boolean weakPassword(String password) {
        if (password.length() < 8) {
            return true;
        }
        for (int i = 0; i < password.length(); i++) {
            if (Character.isDigit(password.charAt(i))) {
                return false;
            }
        }
        return true;
    }
}
