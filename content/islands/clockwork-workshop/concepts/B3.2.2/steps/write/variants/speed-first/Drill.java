public class Drill extends Tool {
    @Override
    public int work(int minutes) {
        return minutes * 4;
    }
    //<edit>
    public int work(int minutes, int speed) {
        return speed * minutes;
    }
    //</edit>
}
