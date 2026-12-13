public class Strategy {
    // First come, first served: each job's waiting time before it starts. All jobs arrive at time 0.
    // fcfsWait({5, 3, 2}) is {0, 5, 8}.
    public int[] fcfsWait(int[] minutes) {
        int[] waits = new int[minutes.length];
        for (int i = 1; i < minutes.length; i++) {
            waits[i] = waits[i - 1] + minutes[i - 1];
        }
        return waits;
    }

    // Round robin: the jobs take turns in index order, up to slice minutes a turn; a job that still needs time
    // waits for its next turn. Return the time each job finishes. roundRobinFinish({5, 3, 2}, 2) is {10, 9, 6}.
    public int[] roundRobinFinish(int[] minutes, int slice) {
        int jobs = minutes.length;
        int[] left = new int[jobs];
        int[] finish = new int[jobs];
        int[] queue = new int[jobs * 10];
        int head = 0;
        int tail = 0;
        for (int i = 0; i < jobs; i++) {
            left[i] = minutes[i];
            queue[tail] = i;
            tail++;
        }
        int clock = 0;
        while (head < tail) {
            int job = queue[head];
            head++;
            int run = Math.min(slice, left[job]);
            clock = clock + run;
            left[job] = left[job] - run;
            if (left[job] == 0) {
                finish[job] = clock;
            } else {
                queue[tail] = job;
                tail++;
            }
        }
        return finish;
    }

    // Priority: the order the jobs run in, as job indexes. The highest priority number goes first; equal
    // priorities run in index order. priorityOrder({2, 5, 2}) is {1, 0, 2}.
    public int[] priorityOrder(int[] priority) {
        int[] order = new int[priority.length];
        for (int i = 0; i < order.length; i++) {
            order[i] = i;
        }
        for (int i = 1; i < order.length; i++) {
            int job = order[i];
            int j = i - 1;
            while (j >= 0 && priority[order[j]] < priority[job]) {
                order[j + 1] = order[j];
                j--;
            }
            order[j + 1] = job;
        }
        return order;
    }
}
