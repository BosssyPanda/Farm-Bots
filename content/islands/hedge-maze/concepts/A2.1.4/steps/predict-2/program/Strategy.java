public class Strategy {
    public int tcpSends(int[] lost) {
        int sends = 0;
        for (int i = 0; i < lost.length; i++) {
            sends = sends + lost[i] + 1;
        }
        return sends;
    }
}
