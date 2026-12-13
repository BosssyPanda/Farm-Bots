public class Strategy {
    // Shift cipher: each capital letter moves key places on through the alphabet, wrapping from Z round to A.
    // Spaces stay as they are. lock("XYZ", 3) is "ABC".
    public String lock(String message, int key) {
        return "";
    }

    // The same key undoes it: each capital letter moves key places back. unlock("ABC", 3) is "XYZ".
    public String unlock(String secret, int key) {
        return "";
    }

    // Message to the power key, remainder on dividing by modulus. Multiply key times and take the remainder
    // after every multiplication, so the numbers stay small. seal(4, 3, 33) is 31 (4 * 4 * 4 = 64; 64 % 33 = 31).
    public long seal(long message, long key, long modulus) {
        return 0;
    }
}
