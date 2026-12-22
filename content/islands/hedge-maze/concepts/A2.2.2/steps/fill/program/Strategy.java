public class Strategy {
    // lookup acts as a DNS server: it turns a name into an address.
    // names[i] and addresses[i] belong together. An unknown name returns -1.
    public int lookup(int[] names, int[] addresses, int name) {
        for (int i = 0; i < ________.length; i++) {
            if (names[i] == ________) {
                return ________[i];
            }
        }
        return -1;
    }
}
