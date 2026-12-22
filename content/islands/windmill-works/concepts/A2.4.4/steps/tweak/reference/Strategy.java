public class Strategy {
    public String unlock(String secret, int key) {
        StringBuilder message = new StringBuilder();
        for (int i = 0; i < secret.length(); i++) {
            char c = secret.charAt(i);
            // Chars are numbers underneath, so this tests for a capital letter.
            if (c >= 'A' && c <= 'Z') {
                // Moving back can go below 0, so + 26 comes before % 26.
                message.append((char) ('A' + (c - 'A' /*<edit>*/-/*</edit>*/ key + 26) % 26));
            } else {
                message.append(c);
            }
        }
        return message.toString();
    }
}
