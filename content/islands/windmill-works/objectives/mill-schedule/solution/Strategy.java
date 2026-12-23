public class Strategy {
    // First come, first served: each job's waiting time before it starts. All jobs arrive at time 0.
    // fcfsWait({5, 3, 2}) is {0, 5, 8}.
    public int[] fcfsWait(int[] minutes) {
        int[] waits = new int[minutes.length];
        int clock = 0;
        for (int i = 0; i < minutes.length; i++) {
            // Write 2 lines: first store the clock as this job's wait,
            // then add this job's minutes to the clock.
            waits[i] = clock;
            clock = clock + minutes[i];
        }
        return waits;
    }

    // Round robin: the jobs take turns in index order, up to slice minutes a turn; a job that still needs time
    // waits for its next turn. Return the time each job finishes. roundRobinFinish({5, 3, 2}, 2) is {10, 9, 6}.
    public int[] roundRobinFinish(int[] minutes, int slice) {
        int[] left = new int[minutes.length];
        for (int i = 0; i < minutes.length; i++) {
            left[i] = minutes[i];
        }
        int[] finish = new int[minutes.length];
        int clock = 0;
        int unfinished = minutes.length;
        while (unfinished > 0) {
            for (int i = 0; i < minutes.length; i++) {
                if (left[i] > 0) {
                    // Change the next line: a turn lasts the smaller of slice and left[i].
                    // Now it gives the whole job 1 turn, which is wrong.
                    int run = Math.min(slice, left[i]);
                    clock = clock + run;
                    left[i] = left[i] - run;
                    if (left[i] == 0) {
                        finish[i] = clock;
                        unfinished--;
                    }
                }
            }
        }
        return finish;
    }

    // Priority: the order the jobs run in, as job indexes. The highest priority number goes first; equal
    // priorities run in index order. priorityOrder({2, 5, 2}) is {1, 0, 2}.
    public int[] priorityOrder(int[] priority) {
        int[] order = new int[priority.length];
        boolean[] used = new boolean[priority.length];
        for (int place = 0; place < priority.length; place++) {
            int best = -1;
            for (int i = 0; i < priority.length; i++) {
                // Write the if block (2 lines): when job i is not used yet and
                // beats the best so far (or no best exists yet), best becomes i.
                if (!used[i] && (best == -1 || priority[i] > priority[best])) {
                    best = i;
                }
            }
            used[best] = true;
            order[place] = best;
        }
        return order;
    }
}
