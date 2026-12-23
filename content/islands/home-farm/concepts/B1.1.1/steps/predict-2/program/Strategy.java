public class Strategy {
    public int level(int moisture) {
        if (moisture <= 25) {
            return 1;
        }
        if (moisture <= 60) {
            return 2;
        }
        return 3;
    }
}
