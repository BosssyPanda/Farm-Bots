public class Strategy {
    public int bitsNeeded(int number) {
        int count = 0;
        int rest = number;
        while (rest > 0) {
            rest = rest / 2;
            count++;
        }
        return count;
    }
}
