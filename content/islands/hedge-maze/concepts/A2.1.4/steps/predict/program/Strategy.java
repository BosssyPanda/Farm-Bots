public class Strategy {
    // lost[i] is 1 when packet i is lost on its first send, else 0.
    public int lostCount(int[] lost) {
        int total = 0;
        for (int i = 0; i < lost.length; i++) {
            total = total + lost[i];
        }
        return total;
    }

    // TCP sends every packet once. It sends each lost packet once more.
    public int tcpSends(int[] lost) {
        return lost.length + lostCount(lost);
    }
}
