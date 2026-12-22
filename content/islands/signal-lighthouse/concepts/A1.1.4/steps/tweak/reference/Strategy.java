public class Strategy {
    // accessTime returns the ticks of all reads. A read that hits the cache takes 1 tick.
    // A read that misses goes to RAM, which is slower: 10 ticks.
    public int accessTime(int hits, int misses) {
        return hits * 1 + misses * /*<edit>*/10/*</edit>*/;
    }
}
