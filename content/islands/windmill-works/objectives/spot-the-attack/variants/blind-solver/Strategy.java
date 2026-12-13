public class Strategy {
    public boolean injection(String input) {
        return input.indexOf("'") >= 0 || input.indexOf(";") >= 0 || input.indexOf("--") >= 0;
    }

    public boolean script(String input) {
        for (int i = 0; i + 7 <= input.length(); i++) {
            if (input.substring(i, i + 7).equalsIgnoreCase("<script")) {
                return true;
            }
        }
        return false;
    }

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
