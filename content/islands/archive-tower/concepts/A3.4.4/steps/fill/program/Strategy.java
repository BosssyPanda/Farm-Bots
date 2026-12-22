public class Strategy {
    // gapAfter moves amount from 1 account to another, all or nothing.
    // It returns 0 and changes nothing when the sender holds too little.
    public int gapAfter(int[] balance, int from, int to, int amount) {
        if (balance[from] ________ amount) {
            return 0;
        }
        balance[from] = balance[from] ________ amount;
        balance[to] = balance[to] ________ amount;
        return balance[to] - balance[from];
    }
}
