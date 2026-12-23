public class Strategy {
    // Return the exact number of checks a loop over n prices makes: one check per price.
    // Example: for 5 prices the answer is 5.
    public long scanChecks(int n) {
        return n;
    }

    // Return how many checks the halving search makes on n sorted prices (see Lesson, Full task).
    // Examples: n = 1 gives 1, n = 7 gives 3, n = 8 gives 4.
    public long halvingChecks(int n) {
        int items = n;
        long checks = 0;
        while (items > 0) {
            checks = checks + 1;
            items = items / 2;
        }
        return checks;
    }

    // Return how many pairs of stalls the double loop compares for n stalls (see Lesson, Full task).
    // Examples: n = 1 gives 0, n = 4 gives 6.
    // n can be 1,000,000, so a loop is too slow. Use a formula.
    public long pairChecks(int n) {
        long stalls = n;
        return stalls * (stalls - 1) / 2;
    }
}
