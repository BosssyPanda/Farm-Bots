public class Strategy {
    public String lock(String message, int key) {
        StringBuilder secret = new StringBuilder();
        for (int i = 0; i < message.length(); i++) {
            char c = message.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                secret.append((char) ('A' + (c - 'A' + key) % 26));
            } else {
                secret.append(c);
            }
        }
        return secret.toString();
    }

    public String unlock(String secret, int key) {
        StringBuilder message = new StringBuilder();
        for (int i = 0; i < secret.length(); i++) {
            char c = secret.charAt(i);
            if (c >= 'A' && c <= 'Z') {
                message.append((char) ('A' + (c - 'A' - key + 26) % 26));
            } else {
                message.append(c);
            }
        }
        return message.toString();
    }

    public long seal(long message, long key, long modulus) {
        long result = 1;
        for (long i = 0; i < key; i++) {
            result = result * message % modulus;
        }
        return result;
    }
}
