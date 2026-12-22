public class Strategy {
    public int pow2(int n) {
        if (n == 0) {
            return 1;
        }
        //<edit>
        return pow2(n - 1) * 2;
        //</edit>
    }
}
