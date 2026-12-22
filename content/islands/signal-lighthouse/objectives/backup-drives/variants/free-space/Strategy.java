public class Strategy {
    public int filesThatFit(int[] sizes, int capacity) {
        int free = capacity;
        int count = 0;
        for (int size : sizes) {
            if (size <= free) {
                free = free - size;
                count++;
            }
        }
        return count;
    }

    public int drivesNeeded(int[] sizes, int capacity) {
        int drives = 1;
        int free = capacity;
        for (int size : sizes) {
            if (size > free) {
                drives++;
                free = capacity;
            }
            free = free - size;
        }
        return drives;
    }

    public int copySeconds(int size, int speed) {
        int seconds = 0;
        int copied = 0;
        while (copied < size) {
            copied = copied + speed;
            seconds++;
        }
        return seconds;
    }
}
