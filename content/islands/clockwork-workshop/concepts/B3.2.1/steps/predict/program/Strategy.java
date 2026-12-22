public class Strategy {
    public int made(int hours) {
        Press press = new Press(2);
        return press.output(hours);
    }
}
