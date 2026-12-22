public class Strategy {
    // A queue is empty when head equals tail.
    public boolean isEmpty(int head, int tail) {
        //<edit>
        return head != tail;
        //</edit>
    }
}
