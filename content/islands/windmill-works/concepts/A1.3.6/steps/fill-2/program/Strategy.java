public class Strategy {
    public boolean settled(int speed, int target, int tolerance) {
        int error = target - speed;
        if (error ________ 0) {
            error = -error;
        }
        return error <= ________;
    }
}
