public class Strategy {
    public int howMany(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        int count = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (head != tail) {
                    tail = tail + 1;
                    count = count + 1;
                }
            } else {
                queue[tail] = events[i];
                tail = tail + 1;
            }
        }
        return count;
    }
}
