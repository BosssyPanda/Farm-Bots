public class Strategy {
    // sizes and capacity are in GB. The files go on 1 drive in order. A file is saved when
    // it still fits in the free space, else it is skipped. Return how many files are saved.
    // {4, 3, 5, 2} and capacity 10 return 3.
    public int filesThatFit(int[] sizes, int capacity) {
        int used = 0;
        int saved = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] <= capacity) {
                used = used + sizes[i];
                saved++;
            }
        }
        return saved;
    }

    // The files go on a drive in order. When the next file does not fit, a new drive starts
    // and the file goes on it. The drive before is not used again. Return the drives used.
    // {4, 3, 5, 2} and capacity 10 return 2.
    public int drivesNeeded(int[] sizes, int capacity) {
        int drives = 1;
        int used = 0;
        for (int i = 0; i < sizes.length; i++) {
            if (used + sizes[i] > capacity) {
                drives++;
                used = 0;
            }
            used = used + sizes[i];
        }
        return drives;
    }

    // Return the seconds to copy size GB at speed GB per second. A part of a second counts
    // as a whole second. copySeconds(11, 5) returns 3.
    public int copySeconds(int size, int speed) {
        int seconds = size / speed;
        if (size % speed > 0) {
            seconds++;
        }
        return seconds;
    }
}
