public class Strategy {
    // transfer moves amount from 1 account to another, all or nothing.
    // It returns false and changes nothing when the sender holds too little.
    public boolean transfer(int[] balance, int from, int to, int amount) {
        if (balance[from] ________ amount) {
            return false;
        }
        balance[from] = balance[from] ________ amount;
        balance[to] = balance[to] ________ amount;
        return true;
    }
}
