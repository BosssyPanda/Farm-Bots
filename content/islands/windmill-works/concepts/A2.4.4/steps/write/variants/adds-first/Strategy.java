public class Strategy {
    public String unlock(String secret, int key) {
        StringBuilder message = new StringBuilder();
        for (int i = 0; i < secret.length(); i++) {
            char c = secret.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                //<edit>
                message.append((char) ('A' + (c - 'A' + 26 - key) % 26));
                //</edit>
            } else {
                message.append(c);
            }
        }
        return message.toString();
    }
}
