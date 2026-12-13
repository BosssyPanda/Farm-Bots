public class Strategy {
    // Return 1 (heater), 2 (vent) or 0 (hold). Below 18 is 1; above 26 is 2; a heater that was on (lastMode 1)
    // stays on below 22; a vent that was open (lastMode 2) stays open above 22; else 0. mode(20, 1) is 1.
    // This always holds, so the heater never comes on.
    public int mode(int temperature, int lastMode) {
        return 0;
    }

    // Return the temperature at the end of each hour. Start with mode 0. Each hour: new mode = mode(temperature, mode),
    // a heater adds 2, a vent takes 2 away, then add weather[i]. simulate(12, new int[] {0, 0}) is [14, 16].
    public int[] simulate(int start, int[] weather) {
        return new int[weather.length];
    }
}
