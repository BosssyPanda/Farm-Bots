public class Strategy {
    // An in-memory database reads from main memory. The goal says what 1 read costs.
    // memoryTime returns the ticks that reads cost. It charges too much for each one.
    public int memoryTime(int reads) {
        int perRead = /*<edit>*/8/*</edit>*/;
        return reads * perRead;
    }
}
