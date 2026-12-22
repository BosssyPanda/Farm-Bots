public class Strategy {
    public int made(int power, int hours) {
        Press press = new Press(power);
        return press.output(hours);
    }
}
