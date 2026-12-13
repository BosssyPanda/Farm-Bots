public class Strategy {
    public int packs(int crops) {
        if (crops > 4) {
            return crops / 4;
        }
        return 0;
    }
}
