public class Strategy {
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
                    int run = Math.min(________, left[i]);
                    clock = clock + run;
                    left[i] = left[i] - ________;
                    if (left[i] == 0) {
                        finish[i] = ________;
                        unfinished--;
                    }
                }
            }
        }
        return finish;
    }
}
