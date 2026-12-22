public class Strategy {
    public String lock(String message, int key) {
        StringBuilder secret = new StringBuilder();
        for (int i = 0; i < message.length(); i++) {
            char c = message.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                secret.append((char) ('A' + (c - 'A' + ________) % ________));
            } else {
                secret.append(________);
            }
        }
        return secret.toString();
    }
}
