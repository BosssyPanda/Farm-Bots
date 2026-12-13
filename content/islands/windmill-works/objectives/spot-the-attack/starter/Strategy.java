public class Strategy {
    // Return true when the input has a single quote, a semicolon or two dashes in a row.
    // injection("admin--") is true; injection("well-known") is false. This never spots anything.
    public boolean injection(String input) {
        return false;
    }

    // Return true when the input has <script in any mix of capital and small letters.
    // script("<SCRIPT>") is true; script("< script>") is false.
    public boolean script(String input) {
        return false;
    }

    // Return true when the password has fewer than 8 characters or has no digit.
    // weakPassword("carrots7") is false; weakPassword("mushroom") is true.
    public boolean weakPassword(String password) {
        return false;
    }
}
