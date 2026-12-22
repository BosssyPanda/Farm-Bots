public class Strategy {
    // Each request is given to a peer in turn, and the busiest peer is found afterwards.
    public int busiestLoad(int requests, int machines, boolean peerToPeer) {
        if (!peerToPeer) {
            return requests;
        }
        int[] load = new int[machines];
        for (int r = 0; r < requests; r++) {
            load[r % machines]++;
        }
        int busiest = 0;
        for (int m = 0; m < machines; m++) {
            if (load[m] > busiest) {
                busiest = load[m];
            }
        }
        return busiest;
    }

    public boolean stillWorks(int[] up, boolean peerToPeer) {
        int working = 0;
        for (int m = 0; m < up.length; m++) {
            working = working + up[m];
        }
        if (peerToPeer) {
            return working > 0;
        }
        return up[0] == 1;
    }

    public int loadGap(int requests, int machines) {
        int server = busiestLoad(requests, machines, false);
        int peer = busiestLoad(requests, machines, true);
        return server - peer;
    }
}
