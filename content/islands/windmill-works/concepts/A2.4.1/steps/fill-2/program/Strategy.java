public class Strategy {
    public int countStopped(int[] ports, int a, int b) {
        int stopped = 0;
        for (int i = 0; i < ports.length; i++) {
            if (ports[i] != a ________ ports[i] ________ b) {
                stopped++;
            }
        }
        return stopped;
    }
}
