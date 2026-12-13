public class Strategy {
    // Return the ids in the order they were served. A number from 1 to 99 is a boat joining the back of the queue; a 0 serves the boat at the front.
    // A 0 on an empty queue does nothing. served({5, 8, 0, 3, 0, 0}) is {5, 8, 3}.
    public int[] served(int[] events) {
        return new int[0];
    }

    // Return the id at the front of the queue after all the events, or -1 when the queue is empty.
    // nextUp({5, 8, 0}) is 8.
    public int nextUp(int[] events) {
        return -1;
    }
}
