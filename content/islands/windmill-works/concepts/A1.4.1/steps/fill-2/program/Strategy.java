public class Strategy {
    public int jitTime(int runs, int hot, int slow, int fast) {
        int time = 0;
        for (int r = 0; r < runs; r++) {
            if (r ________ hot) {
                time = time + slow;
            } else {
                time = time + ________;
            }
        }
        return time;
    }
}
