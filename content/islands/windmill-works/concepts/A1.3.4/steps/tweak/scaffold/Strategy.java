public class Strategy {
    // interruptWork returns the units of work for all the events when each uses an interrupt.
    // signal[t] is 1 when an event happens at tick t. Each event costs cost units.
    public int interruptWork(int[] signal, int cost) {
        int work = /*<edit>*/cost/*</edit>*/;
        for (int t = 0; t < signal.length; t++) {
            if (signal[t] == 1) {
                work = work + cost;
            }
        }
        return work;
    }
}
