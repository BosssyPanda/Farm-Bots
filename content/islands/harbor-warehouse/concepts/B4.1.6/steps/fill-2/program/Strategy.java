public class Strategy {
    public int place(String key) {
        boolean[] taken = new boolean[4];
        taken[1] = true;
        taken[2] = true;
        int slot = key.________() % 4;
        while (taken[slot]) {
            slot = ________;
        }
        return slot;
    }
}
