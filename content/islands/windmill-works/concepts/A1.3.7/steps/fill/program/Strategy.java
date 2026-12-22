public class Strategy {
    public int mode(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        } else if (lastMode == 1 && temperature < 22) {
            return 1;
        }
        return 0;
    }

    public int[] simulate(int start, int[] weather) {
        int[] result = new int[________];
        int temperature = start;
        int current = 0;   // current holds the mode: 1 heater on, 0 hold.
        for (int i = 0; i < weather.length; i++) {
            current = mode(temperature, ________);
            if (current == 1) {
                temperature = temperature + 2;
            }
            temperature = temperature + weather[i];   // weather[i] is the change in hour i
            result[i] = ________;
        }
        return result;
    }
}
