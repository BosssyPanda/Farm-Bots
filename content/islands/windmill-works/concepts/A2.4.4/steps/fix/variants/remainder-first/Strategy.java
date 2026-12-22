public class Strategy {
    public long seal(int message, int key, int modulus) {
        long result = 1;
        for (int i = 0; i < key; i++) {
            result = result % modulus * message;
        }
        return result % modulus;
    }
}
