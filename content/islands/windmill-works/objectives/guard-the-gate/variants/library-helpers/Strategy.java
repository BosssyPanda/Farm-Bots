public class Strategy {
    // Library helpers: Character.isLetterOrDigit tests one character.
    public boolean validName(String name) {
        if (name.length() < 3 || name.length() > 12) {
            return false;
        }
        for (int i = 0; i < name.length(); i++) {
            if (!Character.isLetterOrDigit(name.charAt(i))) {
                return false;
            }
        }
        return true;
    }

    // Five replace calls, with & first so the & in later replacements is not changed again.
    public String escape(String text) {
        String result = text.replace("&", "&amp;");
        result = result.replace("<", "&lt;");
        result = result.replace(">", "&gt;");
        result = result.replace("\"", "&quot;");
        result = result.replace("'", "&#39;");
        return result;
    }

    // Count each kind of character with the Character helpers.
    public boolean strongPassword(String password) {
        int digits = 0;
        int capitals = 0;
        int smalls = 0;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (Character.isDigit(c)) {
                digits++;
            }
            if (Character.isUpperCase(c)) {
                capitals++;
            }
            if (Character.isLowerCase(c)) {
                smalls++;
            }
        }
        return password.length() >= 8 && digits > 0 && capitals > 0 && smalls > 0;
    }
}
