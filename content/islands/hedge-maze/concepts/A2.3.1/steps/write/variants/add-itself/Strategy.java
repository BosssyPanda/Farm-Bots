public class Strategy {
    // addressCount: how many different addresses bits bits can make. Each bit is 0 or 1.
    public int addressCount(int bits) {
        int count = 1;
        for (int b = 0; b < bits; b++) {
            //<edit>
            count = count + count;
            //</edit>
        }
        return count;
    }
}
