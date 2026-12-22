public class Strategy {
    public int fast(int minutes) {
        return new Drill().work(minutes, /*<edit>*/1/*</edit>*/);
    }
}
