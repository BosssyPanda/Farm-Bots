public class Hammer extends Tool {
    @Override
    public int work(int minutes) {
        return minutes * 2;
    }
}
