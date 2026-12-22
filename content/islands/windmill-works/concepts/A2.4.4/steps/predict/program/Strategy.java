public class Strategy {
    // Public-key systems seal a message: message to the power key,
    // keeping only the remainder on dividing by modulus.
    // Sealing with a public key, then with the matching private key, gives the message back.
    // result * message % modulus multiplies first, then takes the remainder.
    public int seal(int message, int key, int modulus) {
        int result = 1;
        for (int i = 0; i < key; i++) {
            result = result * message % modulus;
        }
        return result;
    }
}
