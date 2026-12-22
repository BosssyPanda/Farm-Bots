public class Strategy {
    // queue holds the boats. head is the index of the front boat.
    // tail is the index of the next free place.
    // front returns the front boat, or -1 when the queue is empty.
    public int front(int[] queue, int head, int tail) {
        if (head == tail) {
            return -1;
        }
        return queue[/*<edit>*/head/*</edit>*/];
    }
}
