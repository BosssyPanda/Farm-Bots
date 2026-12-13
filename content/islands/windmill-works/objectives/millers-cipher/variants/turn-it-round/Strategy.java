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
    // Moving back by key is moving on by 26 - key.
    public String unlock(String secret, int key) {
        return lock(secret, 26 - key);
    }

    // Message to the power key, remainder on dividing by modulus. Multiply key times and take the remainder
    // after every multiplication, so the numbers stay small. seal(4, 3, 33) is 31 (4 * 4 * 4 = 64; 64 % 33 = 31).
    public long seal(long message, long key, long modulus) {
        long result = 1;
        long turns = key;
        while (turns > 0) {
            result = result * message % modulus;
            turns--;
        }
        return result;
    }
}
