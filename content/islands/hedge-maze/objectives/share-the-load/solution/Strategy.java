public class Strategy {
    // Machine 0 is the server. With peerToPeer false the server answers all requests.
    // With peerToPeer true the machines share them as equally as they can: return the busiest one's share.
    // For 10 requests and 4 machines, the server answers 10 and the busiest peer answers 3.
    public int busiestLoad(int requests, int machines, boolean peerToPeer) {
        if (!peerToPeer) {
            return requests;
        }
        int share = requests / machines;
        if (requests % machines > 0) {
            share++;
        }
        return share;
    }

    // up[m] is 1 when machine m works. Client-server needs machine 0. Peer-to-peer needs any machine.
    // For {0, 1, 1, 1} the answer is false for client-server and true for peer-to-peer.
    public boolean stillWorks(int[] up, boolean peerToPeer) {
        if (!peerToPeer) {
            return up[0] == 1;
        }
        for (int m = 0; m < up.length; m++) {
            if (up[m] == 1) {
                return true;
            }
        }
        return false;
    }

    // Return how many more requests the server answers than the busiest peer. The example gives 7.
    public int loadGap(int requests, int machines) {
        return busiestLoad(requests, machines, false) - busiestLoad(requests, machines, true);
    }
}
