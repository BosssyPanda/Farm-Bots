public class Strategy {
    // Mode 0 is hold, 1 is heater on and 2 is vent open.
    // The heater rule is done. Write the same kind of rule for the vent.
    public int mode(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        } else if (temperature > 26) {
            return 2;
        } else if (lastMode == 1 && temperature < 22) {
            return 1;
        }
        //<edit>
        if (lastMode == 2 && temperature < 22) {
            return 2;
        }
        //</edit>
        return 0;
    }
}
