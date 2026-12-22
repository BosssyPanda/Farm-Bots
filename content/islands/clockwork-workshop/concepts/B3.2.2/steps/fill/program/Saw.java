public class Saw extends Tool {
    @Override
    public int work(int minutes) {
        return minutes / 3;
    }
}
