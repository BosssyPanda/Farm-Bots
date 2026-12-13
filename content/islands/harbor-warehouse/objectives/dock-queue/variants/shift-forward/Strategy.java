public class Strategy {
    public int[] served(int[] events) {
        int[] queue = new int[events.length];
        int count = 0;
        int[] done = new int[events.length];
        int doneCount = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (count > 0) {
                    done[doneCount] = queue[0];
                    doneCount = doneCount + 1;
                    for (int j = 0; j < count - 1; j++) {
                        queue[j] = queue[j + 1];
                    }
                    count = count - 1;
                }
            } else {
                queue[count] = events[i];
                count = count + 1;
            }
        }
        int[] result = new int[doneCount];
        for (int i = 0; i < doneCount; i++) {
            result[i] = done[i];
        }
        return result;
    }

    public int nextUp(int[] events) {
        int[] queue = new int[events.length];
        int count = 0;
        for (int i = 0; i < events.length; i++) {
            if (events[i] == 0) {
                if (count > 0) {
                    for (int j = 0; j < count - 1; j++) {
                        queue[j] = queue[j + 1];
                    }
                    count = count - 1;
                }
            } else {
                queue[count] = events[i];
                count = count + 1;
            }
        }
        if (count == 0) {
            return -1;
        }
        return queue[0];
    }
}
