public class Strategy {
    public int packs(int crops) {
        int full = 0;
        int left = crops;
        while (left >= 6) {
            left = left - 6;
            full++;
        }
        return full;
    }
}
