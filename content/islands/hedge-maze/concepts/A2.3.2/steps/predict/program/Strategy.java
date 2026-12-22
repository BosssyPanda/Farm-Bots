public class Strategy {
    // signalLeft: the strength of a signal after distance units of cable.
    // It loses lossPerUnit for every unit, and it never drops below 0.
    public int signalLeft(int strength, int lossPerUnit, int distance) {
        int left = strength - lossPerUnit * distance;
        if (left < 0) {
            left = 0;
        }
        return left;
    }
}
