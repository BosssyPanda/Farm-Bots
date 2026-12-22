public class Strategy {
    // busiestLoad: how many requests the busiest machine answers.
    // Machine 0 is the server. Peers share the requests as equally as they can.
    public int busiestLoad(int requests, int machines, boolean peerToPeer) {
        if (!________) {
            return requests;
        }
        int share = requests / machines;
        if (requests ________ machines > 0) {
            share++;
        }
        return ________;
    }
}
