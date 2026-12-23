public class Strategy {
    public int mix(int seed, int rounds, int modulus) {
        int value = seed;
        for (int i = 0; i < rounds; i++) {
            value = (value * 4 + 3) % modulus;
        }
        return value;
    }
}
