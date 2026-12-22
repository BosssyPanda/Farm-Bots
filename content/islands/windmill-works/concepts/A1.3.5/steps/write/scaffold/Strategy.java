public class Strategy {
    // countWaiting returns how many tasks wait for another task.
    // waitsFor[i] is the task that task i waits for, or -1 when it waits for none.
    public int countWaiting(int[] waitsFor) {
        int waiting = 0;
        for (int i = 0; i < waitsFor.length; i++) {
            //<edit>
            // If task i waits for another task, add 1 to waiting.
            //</edit>
        }
        return waiting;
    }
}
