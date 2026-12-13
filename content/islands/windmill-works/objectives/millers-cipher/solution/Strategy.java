public class Strategy {
    // Shift cipher: each capital letter moves key places on through the alphabet, wrapping from Z round to A.
    // Spaces stay as they are. lock("XYZ", 3) is "ABC".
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

    // The same key undoes it: each capital letter moves key places back. unlock("ABC", 3) is "XYZ".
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

    // Message to the power key, remainder on dividing by modulus. Multiply key times and take the remainder
    // after every multiplication, so the numbers stay small. seal(4, 3, 33) is 31 (4 * 4 * 4 = 64; 64 % 33 = 31).
    public long seal(long message, long key, long modulus) {
        long result = 1;
        for (long i = 0; i < key; i++) {
            result = result * message % modulus;
        }
        return result;
    }
}
