public class Strategy {
    // First come, first served: each job's waiting time before it starts. All jobs arrive at time 0.
    // fcfsWait({5, 3, 2}) is {0, 5, 8}.
    public int[] fcfsWait(int[] minutes) {
        return new int[0];
    }

    // Round robin: the jobs take turns in index order, up to slice minutes a turn; a job that still needs time
    // waits for its next turn. Return the time each job finishes. roundRobinFinish({5, 3, 2}, 2) is {10, 9, 6}.
    public int[] roundRobinFinish(int[] minutes, int slice) {
        return new int[0];
    }

    // Priority: the order the jobs run in, as job indexes. The highest priority number goes first; equal
    // priorities run in index order. priorityOrder({2, 5, 2}) is {1, 0, 2}.
    public int[] priorityOrder(int[] priority) {
        return new int[0];
    }
}
