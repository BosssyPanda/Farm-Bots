public class Strategy {
    // The OS has many duties. This challenge covers 3: security, accounting and memory management.
    // Security: a user may open a file only when userLevel is at least fileLevel.
    // Return true when the user may open it. Levels 2 and 2 give true. Levels 1 and 3 give false.
    public boolean allowed(int userLevel, int fileLevel) {
        if (userLevel >= fileLevel) {
            return true;
        }
        return false;
    }

    // Accounting: owner[i] is the user who ran job i and minutes[i] is how long it ran.
    // Return the total minutes of the jobs that user userId ran.
    // Owner {0, 1, 0}, minutes {5, 3, 4} and userId 0 give 9.
    public int usage(int[] owner, int[] minutes, int userId) {
        int total = 0;
        for (int i = 0; i < owner.length; i++) {
            if (owner[i] == userId) {
                total += minutes[i];
            }
        }
        return total;
    }

    // Memory management: holes[i] is the size of free hole i in memory.
    // Return the index of the first hole that is at least size big, or -1 when none is.
    // Holes {3, 9, 5} and size 4 give 1.
    public int firstFit(int[] holes, int size) {
        int found = -1;
        for (int i = holes.length - 1; i >= 0; i--) {
            if (holes[i] >= size) {
                found = i;
            }
        }
        return found;
    }
}
