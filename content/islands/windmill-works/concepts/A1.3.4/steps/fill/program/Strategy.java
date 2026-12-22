public class Strategy {
    // pollLag returns how many ticks an event at tick event waits for the next poll.
    // rest is how far the event is past the last poll.
    // Example: event at tick 7, interval 3. The last poll was tick 6, the next is 9. The wait is 2.
    public int pollLag(int event, int interval) {
        int rest = event % interval;
        if (rest ________ 0) {
            return 0;
        }
        return ________ - ________;
    }
}
