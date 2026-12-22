public class Strategy {
    public int made(int hours) {
        return new Press(2).output(hours);
    }
}
