public class Strategy {
    // Return true when the name has 3 to 12 characters and every one is a letter or a digit.
    // validName("abc") is true; validName("red barn") is false.
    public boolean validName(String name) {
        if (name.length() < 3 || name.length() > 12) {
            return false;
        }
        for (int i = 0; i < name.length(); i++) {
            char c = name.charAt(i);
            boolean ok = (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9');
            if (!ok) {
                return false;
            }
        }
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
            } else if (c == '\'') {
                out.append("&#39;");
            } else {
                out.append(c);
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
            } else if (c >= 'A' && c <= 'Z') {
                hasCapital = true;
            } else if (c >= 'a' && c <= 'z') {
                hasSmall = true;
            }
        }
        return hasDigit && hasCapital && hasSmall;
    }
}
