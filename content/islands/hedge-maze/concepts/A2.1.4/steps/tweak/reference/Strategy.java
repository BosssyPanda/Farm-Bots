public class Strategy {
    // udpArrived returns how many packets arrive. lost[i] is 1 when packet i is lost.
    // UDP never sends a lost packet again.
    public int udpArrived(int[] lost) {
        int arrived = /*<edit>*/0/*</edit>*/;
        for (int i = 0; i < lost.length; i++) {
            if (lost[i] == 0) {
                arrived++;
            }
        }
        return arrived;
    }
}
