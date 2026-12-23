public class Strategy {
    public int taskAfter(int[] waitsFor, int start, int steps) {
        int task = start;
        for (int s = 0; s < steps; s++) {
            task = waitsFor[task];
        }
        return task;
    }
}
