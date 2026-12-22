public class Strategy {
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

    // loadGap: how many more requests the server answers than the busiest peer.
    public int loadGap(int requests, int machines) {
        int gap = 0;
        //<edit>
        gap = requests - busiestLoad(requests, machines, true);
        //</edit>
        return gap;
    }
}
