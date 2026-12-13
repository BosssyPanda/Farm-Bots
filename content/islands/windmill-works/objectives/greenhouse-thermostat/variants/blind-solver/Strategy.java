public class Strategy {
    public int mode(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        }
        if (temperature > 26) {
            return 2;
        }
        if (lastMode == 1 && temperature < 22) {
            return 1;
        }
        if (lastMode == 2 && temperature > 22) {
            return 2;
        }
        return 0;
    }

    public int[] simulate(int start, int[] weather) {
        int[] temps = new int[weather.length];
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
            temps[i] = temperature;
        }
        return temps;
    }
}
