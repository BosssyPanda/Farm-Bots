public class Strategy {
    // transfer moves money from 1 account to another, all or nothing.
    // It refuses and changes nothing when the sender holds less than amount.
    public boolean transfer(int[] balance, int from, int to, int amount) {
        if (balance[from] < amount) {
            return false;
        }
        balance[from] = balance[from] - amount;
        balance[to] = balance[to] + amount;
        return true;
    }

    // senderAfter tries 1 transfer and returns what the sender holds afterwards.
    public int senderAfter(int[] balance, int from, int to, int amount) {
        transfer(balance, from, to, amount);
        return balance[from];
    }
}
