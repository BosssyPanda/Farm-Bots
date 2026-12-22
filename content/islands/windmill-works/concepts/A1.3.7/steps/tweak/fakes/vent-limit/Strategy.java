public class Strategy {
    // lastMode 1 means the heater was already on. The heater starts below 18.
    // The second test keeps a running heater on while the temperature is below a limit.
    public int mode(int temperature, int lastMode) {
        if (temperature < 18) {
            return 1;
        } else if (lastMode == 1 && temperature < /*<edit>*/26/*</edit>*/) {
            return 1;
        }
        return 0;
    }
}
