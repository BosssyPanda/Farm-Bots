public class Strategy {
    public int last(int n) {
        Robot robot = new Robot();
        for (int i = 1; i < n; i++) {
            robot = new Robot();
        }
        return robot.serial();
    }
}
