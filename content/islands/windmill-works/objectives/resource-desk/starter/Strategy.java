public class Strategy {
    // wants[i] is how many units of memory app i asks the operating system for.
    // free is how many units the system has. The apps are served in order.
    // Return the units each app gets: all it asked for when that many are free, else 0.
    // For wants {2, 3, 4} and free 6, it returns {2, 3, 0}.
    public int[] grant(int[] wants, int free) {
        return new int[wants.length];
    }

    // Return how many units are still free after every app has been served. The example gives 1.
    public int unused(int[] wants, int free) {
        return 0;
    }

    // Return how many apps got 0 units because their request did not fit. The example gives 1.
    public int denied(int[] wants, int free) {
        return 0;
    }
}
