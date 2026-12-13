public class Strategy {
    // Return the ids in the order they were served. A number from 1 to 99 is a boat joining the back of the queue; a 0 serves the boat at the front.
    // A 0 on an empty queue does nothing. served({5, 8, 0, 3, 0, 0}) is {5, 8, 3}.
    public int[] served(int[] events) {
        int[] queue = new int[events.length];
        int head = 0;
        int tail = 0;
        int[] done = new int[events.length];
        int count = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (head != tail) {
                    done[count] = queue[head];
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
            result[i] = done[i];
        }
        return result;
    }

    // Return the id at the front of the queue after all the events, or -1 when the queue is empty.
    // nextUp({5, 8, 0}) is 8.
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
