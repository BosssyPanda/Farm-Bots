public class Strategy {
    // Return true when the input has a single quote, a semicolon or two dashes in a row.
    // injection("admin--") is true; injection("well-known") is false.
    public boolean injection(String input) {
        return input.indexOf("'") >= 0 || input.indexOf(";") >= 0 || input.indexOf("--") >= 0;
    }

    // Return true when the input has <script in any mix of capital and small letters.
    // script("<SCRIPT>") is true; script("< script>") is false.
    public boolean script(String input) {
        for (int i = 0; i + 7 <= input.length(); i++) {
            if (input.substring(i, i + 7).equalsIgnoreCase("<script")) {
                return true;
            }
        }
        return false;
    }

    // Return true when the password has fewer than 8 characters or has no digit.
    // weakPassword("carrots7") is false; weakPassword("mushroom") is true.
    public boolean weakPassword(String password) {
        if (password.length() < 8) {
            return true;
        }
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (c >= '0' && c <= '9') {
                return false;
            }
        }
        return true;
    }
}
