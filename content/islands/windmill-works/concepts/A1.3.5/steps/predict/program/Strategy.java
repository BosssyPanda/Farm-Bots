public class Strategy {
    // waitsFor[i] is the task that task i waits for, or -1 when it waits for none.
    // chainEnd follows the waits from start and returns the last task on the way.
    public int chainEnd(int[] waitsFor, int start) {
        int task = start;
        while (waitsFor[task] != -1) {
            task = waitsFor[task];
        }
        return task;
    }
}
