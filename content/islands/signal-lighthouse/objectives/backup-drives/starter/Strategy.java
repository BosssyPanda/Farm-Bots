public class Strategy {
    // sizes and capacity are in GB. The files go on 1 drive in order. A file is saved when
    // it still fits in the free space, else it is skipped. Return how many files are saved.
    // {4, 3, 5, 2} and capacity 10 return 3.
    public int filesThatFit(int[] sizes, int capacity) {
        return 0;
    }

    // The files go on a drive in order. When the next file does not fit, a new drive starts
    // and the file goes on it. The drive before is not used again. Return the drives used.
    // {4, 3, 5, 2} and capacity 10 return 2.
    public int drivesNeeded(int[] sizes, int capacity) {
        return 0;
    }

    // Return the seconds to copy size GB at speed GB per second. A part of a second counts
    // as a whole second. copySeconds(11, 5) returns 3.
    public int copySeconds(int size, int speed) {
        return 0;
    }
}
