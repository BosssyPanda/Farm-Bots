public class Strategy {
    public int afterServing(int[] boats) {
        int[] queue = new int[boats.length];
        int head = 0;
        int tail = 0;
        for (int i = 0; i < boats.length; i++) {
            queue[tail] = boats[i];
            tail = ________;
        }
        head = ________;
        return queue[________];
    }
}
