public class Strategy {
    public int fast(int minutes, int speed) {
        return new Drill().work(minutes, speed);
    }
}
