public class Strategy {
    public int[] fcfsWait(int[] minutes) {
        int[] wait = new int[minutes.length];
        int clock = 0;
        for (int i = 0; i < minutes.length; i++) {
            wait[i] = clock;
            clock = clock + minutes[i];
        }
        return wait;
    }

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

    public int[] priorityOrder(int[] priority) {
        int n = priority.length;
        boolean[] used = new boolean[n];
        int[] order = new int[n];
        for (int k = 0; k < n; k++) {
            int best = -1;
            for (int i = 0; i < n; i++) {
                if (!used[i] && (best == -1 || priority[i] > priority[best])) {
                    best = i;
                }
            }
            used[best] = true;
            order[k] = best;
        }
        return order;
    }
}
