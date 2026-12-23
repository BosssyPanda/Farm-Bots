public class Strategy {
    public boolean enoughDigits(String password) {
        int digits = 0;
        for (int i = 0; i < password.length(); i++) {
            char c = password.charAt(i);
            if (c >= '0' ________ c <= '9') {
                digits ________;
            }
        }
        return digits ________ 3;
    }
}
