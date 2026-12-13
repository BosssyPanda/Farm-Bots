public class Strategy {
    // Return 1 (heater), 2 (vent) or 0 (hold). Below 18 is 1; above 26 is 2; a heater that was on (lastMode 1)
    // stays on below 22; a vent that was open (lastMode 2) stays open above 22; else 0. mode(20, 1) is 1.
    public int mode(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        } else if (temperature > 26) {
            return 2;
        } else if (lastMode == 1 && temperature < 22) {
            return 1;
        } else if (lastMode == 2 && temperature > 22) {
            return 2;
        } else {
            return 0;
        }
    }

    // Return the temperature at the end of each hour. Start with mode 0. Each hour: new mode = mode(temperature, mode),
    // a heater adds 2, a vent takes 2 away, then add weather[i]. simulate(12, new int[] {0, 0}) is [14, 16].
    public int[] simulate(int start, int[] weather) {
        int[] result = new int[weather.length];
        int temperature = start;
        int current = 0;
        for (int i = 0; i < weather.length; i++) {
            current = mode(temperature, current);
            if (current == 1) {
                temperature = temperature + 2;
            } else if (current == 2) {
                temperature = temperature - 2;
            }
            temperature = temperature + weather[i];
            result[i] = temperature;
        }
        return result;
    }
}
