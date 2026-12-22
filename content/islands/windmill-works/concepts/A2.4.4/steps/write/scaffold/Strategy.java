public class Strategy {
    public String unlock(String secret, int key) {
        StringBuilder message = new StringBuilder();
        for (int i = 0; i < secret.length(); i++) {
            char c = secret.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                //<edit>
                // Write 1 line: append the letter that is key places back.
                //</edit>
            } else {
                message.append(c);
            }
        }
        return message.toString();
    }
}
