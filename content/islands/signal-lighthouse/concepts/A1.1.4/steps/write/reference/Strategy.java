public class Strategy {
    // isHit returns true when address is in the cache. 0 means an empty slot.
    public boolean isHit(int[] cache, int address) {
        boolean found = false;
        for (int slot = 0; slot < cache.length; slot++) {
            //<edit>
            if (cache[slot] == address) {
                found = true;
            }
            //</edit>
        }
        return found;
    }
}
