public class Strategy {
    // listed returns true when port is in list.
    public boolean listed(int[] list, int port) {
        for (int i = 0; i < list.length; i++) {
            if (list[i] == port) {
                return true;
            }
        }
        return false;
    }

    // countSlips returns how many attacks a blacklist does not stop.
    public int countSlips(int[] blocked, int[] attacks) {
        int slips = 0;
        for (int i = 0; i < attacks.length; i++) {
            //<edit>
            if (!listed(blocked, attacks[i])) {
                slips++;
            }
            //</edit>
        }
        return slips;
    }
}
