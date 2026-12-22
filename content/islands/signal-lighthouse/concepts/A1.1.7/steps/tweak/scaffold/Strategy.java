public class Strategy {
    // freeSpace returns the GB still free on a drive.
    // Free space is what is left after the used space is taken away from the capacity.
    public int freeSpace(int capacity, int used) {
        return capacity /*<edit>*/+/*</edit>*/ used;
    }
}
