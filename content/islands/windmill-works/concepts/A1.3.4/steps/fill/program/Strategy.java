public class Strategy {
    // pollLag returns how many ticks an event at tick event waits for the next poll.
    // rest is how far the event is past the last poll.
    public int pollLag(int event, int interval) {
        int rest = event % interval;
        if (rest ________ 0) {
            return 0;
        }
        return ________ - ________;
    }
}
