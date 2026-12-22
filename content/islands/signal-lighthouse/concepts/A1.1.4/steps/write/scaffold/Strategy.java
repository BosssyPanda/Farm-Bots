public class Strategy {
    // isHit returns true when address is in the cache. 0 means an empty slot.
    public boolean isHit(int[] cache, int address) {
        boolean found = false;
        for (int slot = 0; slot < cache.length; slot++) {
            //<edit>
            // If cache[slot] holds address, set found to true.
            //</edit>
        }
        return found;
    }
}
