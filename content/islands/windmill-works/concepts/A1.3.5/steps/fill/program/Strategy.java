public class Strategy {
    // chainLength returns how many waits lie between start and the end of its chain.
    // waitsFor[i] is the task that task i waits for, or -1 when it waits for none.
    public int chainLength(int[] waitsFor, int start) {
        int length = 0;
        int task = start;
        while (waitsFor[task] != ________) {
            task = ________;
            length = length + ________;
        }
        return length;
    }
}
