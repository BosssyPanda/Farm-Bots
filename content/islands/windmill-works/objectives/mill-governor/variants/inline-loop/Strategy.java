public class Strategy {
    // The controller's rule: correct half of the error. The error is target - speed.
    // correction(60, 65) is 2: the error 5 halves to 2, because whole-number division drops the half.
    public int correction(int speed, int target) {
        return (target - speed) / 2;
    }

    // The closed loop. For each gust in order: the wind adds the gust to the speed, the sensor reads the speed,
    // the controller works out correction(speed, target), the sails add it to the speed, and the new speed is
    // recorded. Return the recorded speeds, one per gust. govern(60, 65, {3}) is {64}: 63 after the gust, +1.
    public int[] govern(int speed, int target, int[] gusts) {
        int[] recorded = new int[gusts.length];
        int current = speed;
        int step = 0;
        while (step < gusts.length) {
            current = current + gusts[step];
            current = current + (target - current) / 2;
            recorded[step] = current;
            step++;
        }
        return recorded;
    }
}
