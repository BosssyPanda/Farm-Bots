public class Strategy {
    public int bucket(String key) {
        int sum = 0;
        for (int i = 0; i < key.length(); i++) {
            sum = sum + i;
        }
        return sum % 8;
    }
}
