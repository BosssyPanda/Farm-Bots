public class Strategy {
    // leaseLeft returns the minutes a dynamic address stays valid.
    // A DHCP server lends it for lease minutes, and the device has used some of them.
    public int leaseLeft(int lease, int used) {
        int left = lease /*<edit>*/-/*</edit>*/ used;
        return left;
    }
}
