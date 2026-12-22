public class Strategy {
    // Return the exact number of checks a loop over n prices makes: one check per price.
    // Example: for 5 prices the answer is 5.
    public long scanChecks(int n) {
        return n;
    }

    // Return how many checks the halving search makes on n sorted prices (see Lesson, Full task).
    // Examples: n = 1 gives 1, n = 7 gives 3, n = 8 gives 4.
    public long halvingChecks(int n) {
        long checks = 0;
        for (long reach = 1; reach <= n; reach = reach * 2) {
            checks = checks + 1;
        }
        return checks;
    }

    // Return how many pairs of stalls the double loop compares for n stalls (see Lesson, Full task).
    // Examples: n = 1 gives 0, n = 4 gives 6.
    public long pairChecks(int n) {
        long total = 0;
        for (int i = 1; i < n; i++) {
            total = total + i;
        }
        return total;
    }
}
