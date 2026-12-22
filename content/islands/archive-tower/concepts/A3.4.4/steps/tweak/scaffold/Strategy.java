public class Strategy {
    // moveOut takes amount out of account from and returns what it holds afterwards.
    // It adds the amount instead of taking it out.
    public int moveOut(int[] balance, int from, int amount) {
        balance[from] = balance[from] /*<edit>*/+/*</edit>*/ amount;
        return balance[from];
    }
}
