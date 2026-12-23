public class Strategy {
    // Return true when the name has 3 to 12 characters and every one is a letter or a digit.
    // validName("abc") is true; validName("red barn") is false.
    public boolean validName(String name) {
        if (name.length() < 3 || name.length() > 12) {
            return false;
        }
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            // Write 2 things here: a boolean ok that is true when c is a small letter, a capital
            // or a digit (3 ranges joined with ||), then an if that returns false when ok is not true.
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
            if (!ok) {
                return false;
            }
        }
        // Change the next line: every char passed the check, so the name is allowed.
        return true;
    }

    // Return the text with & < > " ' replaced by &amp; &lt; &gt; &quot; &#39; (each character once).
    // escape("<b>") is "&lt;b&gt;".
    public String escape(String text) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c == '&') {
                out.append("&amp;");
            } else if (c == '<') {
                out.append("&lt;");
            } else if (c == '>') {
                out.append("&gt;");
            } else if (c == '"') {
                out.append("&quot;");
            } else {
                // Change this branch: the single quote '\'' must add "&#39;".
                // Every other char is still copied as it is.
                if (c == '\'') {
                    out.append("&#39;");
                } else {
                    out.append(c);
                }
            }
        }
        return out.toString();
    }

    // Return true when the password has at least 8 characters and a digit, a capital and a small letter.
    // strongPassword("Ab3defgh") is true; strongPassword("abcdefg123") is false.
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
            // Write the if block for a small letter here (2 lines).
            if (c >= 'a' && c <= 'z') {
                hasSmall = true;
            }
        }
        // Change the next line: the password is strong when all 3 flags are true.
        return hasDigit && hasCapital && hasSmall;
    }
}
