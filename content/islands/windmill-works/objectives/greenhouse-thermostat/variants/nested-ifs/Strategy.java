public class Strategy {
    // Decide by the last mode first, then by the temperature.
    public int mode(int temperature, int lastMode) {
        if (lastMode == 1) {
            if (temperature < 22) {
                return 1;
            }
            if (temperature > 26) {
                return 2;
            }
            return 0;
        }
        if (lastMode == 2) {
            if (temperature > 22) {
                return 2;
            }
            if (temperature < 18) {
                return 1;
            }
            return 0;
        }
        if (temperature < 18) {
            return 1;
        }
        if (temperature > 26) {
            return 2;
        }
        return 0;
    }

    // The same hour-by-hour loop, written with while.
    public int[] simulate(int start, int[] weather) {
        int[] result = new int[weather.length];
        int temperature = start;
        int current = 0;
        int hour = 0;
        while (hour < weather.length) {
            current = mode(temperature, current);
            if (current == 1) {
                temperature += 2;
            }
            if (current == 2) {
                temperature -= 2;
            }
            temperature += weather[hour];
            result[hour] = temperature;
            hour++;
        }
        return result;
    }
}
