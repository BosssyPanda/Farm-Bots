public class Strategy {
    public int made(int hours) {
        return new Mill(2, 3).output(hours);
    }
}
