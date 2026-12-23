public class Strategy {
    public int blockedAccesses(int[] address, int start, int size) {
        int blocked = 0;
        for (int i = 0; i < address.length; i++) {
            if (address[i] < start || address[i] >= start + size) {
                blocked++;
            }
        }
        return blocked;
    }
}
