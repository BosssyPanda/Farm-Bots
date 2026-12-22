public class Strategy {
    // signal[t] is 1 when a device has an event at tick t, else 0.
    // The CPU polls the device at tick 0 and then every interval ticks. Each poll costs 1 unit.
    // Return the number of polls in the whole signal. For signal of length 9 and interval 3, it gives 3.
    public int pollChecks(int[] signal, int interval) {
        return 0;
    }

    // An event waits until the next poll at or after its tick. Return the total ticks that all events wait.
    // Events at ticks 1 and 6 with interval 3 wait 2 and 0 ticks, so it gives 2.
    public int pollDelay(int[] signal, int interval) {
        return 0;
    }

    // With interrupts, each event costs cost units and waits 0 ticks.
    // Return true when polling uses fewer units than interrupts. With 2 events and cost 2, 3 polls give true.
    public boolean pollingCheaper(int[] signal, int interval, int cost) {
        return false;
    }
}
