public class Strategy {
    public int errorPercent(int tp, int tn, int fp, int fn) {
        int wrong = ________ + fn;
        int all = tp + tn + fp + fn;
        return wrong * 100 / ________;
    }
}
