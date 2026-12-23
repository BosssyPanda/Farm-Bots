public class Strategy {
    public int tryTake(int[] balance, int from, int amount) {
        balance[from] = balance[from] - amount;
        if (balance[from] ________ 0) {
            balance[from] = balance[from] ________ amount;
        }
        return balance[from];
    }
}
