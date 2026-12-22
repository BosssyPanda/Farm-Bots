public class Strategy {
    public int[] test(int n) {
        Robot robot = new Robot();
        for (int i = 1; i < n; i++) {
            robot = new Robot();
        }
        return new int[] {robot.serial(), Robot.built()};
    }
}
