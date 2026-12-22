public class Strategy {
    // A dead band is a gap between 2 limits. The heater starts below 18.
    // It stops only at 22. Between the limits it keeps its last mode.
    // Mode 1 is heater on and adds 2 degrees. Mode 0 is hold.
    public int finish(int start) {
        int temperature = start;
        int mode = 0;
        for (int hour = 0; hour < 3; hour++) {
            mode = pick(temperature, mode);
            if (mode == 1) {
                temperature = temperature + 2;
            }
        }
        return temperature;
    }

    public int pick(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        } else if (lastMode == 1 && temperature < 22) {
            return 1;
        }
        return 0;
    }
}
