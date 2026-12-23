public class Strategy {
    public int update(int value, int reward, int ratePercent) {
        return value + (reward - value) * ratePercent / 100;
    }
}
