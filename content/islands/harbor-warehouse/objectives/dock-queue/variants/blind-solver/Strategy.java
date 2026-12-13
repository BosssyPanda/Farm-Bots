public class Strategy {
    public int[] served(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        int[] out = new int[events.length];
        int count = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (head != tail) {
                    out[count] = queue[head];
                    count = count + 1;
                    head = head + 1;
                }
            } else {
                queue[tail] = events[i];
                tail = tail + 1;
            }
        }
        int[] result = new int[count];
        for (int i = 0; i < count; i++) {
            result[i] = out[i];
        }
        return result;
    }

    public int nextUp(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (head != tail) {
                    head = head + 1;
                }
            } else {
                queue[tail] = events[i];
                tail = tail + 1;
            }
        }
        if (head == tail) {
            return -1;
        }
        return queue[head];
    }
}
