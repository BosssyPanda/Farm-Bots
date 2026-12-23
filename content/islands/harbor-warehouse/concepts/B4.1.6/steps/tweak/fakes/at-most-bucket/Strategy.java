public class Strategy {
    // 2 ways to handle a collision: chaining, where each bucket keeps a short list of its keys,
    // and open addressing, where a key takes the next free bucket.
    public boolean collide(String first, String second) {
        return bucket(first) /*<edit>*/<=/*</edit>*/ bucket(second);
    }

    public int bucket(String key) {
        int sum = 0;
        for (int i = 0; i < key.length(); i++) {
            sum = sum + key.charAt(i);
        }
        return sum % 8;
    }
}
