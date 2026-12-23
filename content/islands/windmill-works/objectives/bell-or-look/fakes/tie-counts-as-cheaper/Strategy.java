public class Strategy {
    // signal[t] is 1 when a device has an event at tick t, else 0.
    // The CPU polls the device at tick 0 and then every interval ticks. Each poll costs 1 unit.
    // Return the number of polls in the whole signal. For signal of length 9 and interval 3, it gives 3.
    public int pollChecks(int[] signal, int interval) {
        int checks = 0;
        for (int t = 0; t < signal.length; t++) {
            if (t % interval == 0) {
                checks++;
            }
        }
        return checks;
    }

    // An event waits until the next poll at or after its tick. Return the total ticks that all events wait.
    // Events at ticks 1 and 6 with interval 3 wait 2 and 0 ticks, so it gives 2.
    public int pollDelay(int[] signal, int interval) {
        int delay = 0;
        for (int t = 0; t < signal.length; t++) {
            if (signal[t] == 1) {
                int rest = t % interval;
                if (rest != 0) {
                    delay = delay + interval - rest;
                }
            }
        }
        return delay;
    }

    // With interrupts, each event costs cost units and waits 0 ticks.
    // Return true when polling uses fewer units than interrupts. With 2 events and cost 2, 3 polls give true.
    public boolean pollingCheaper(int[] signal, int interval, int cost) {
        int events = 0;
        for (int t = 0; t < signal.length; t++) {
            events = events + signal[t];
        }
        return pollChecks(signal, interval) <= events * cost;
    }
}
