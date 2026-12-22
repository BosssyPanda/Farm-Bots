public class Strategy {
    // countChecks returns how many times the CPU polls a device in length ticks.
    // It polls at tick 0 and then every interval ticks.
    public int countChecks(int length, int interval) {
        int checks = 0;
        for (int t = 0; t < length; t++) {
            if (t % interval == 0) {
                checks++;
            }
        }
        return checks;
    }
}
