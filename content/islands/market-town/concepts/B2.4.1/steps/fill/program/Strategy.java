public class Strategy {
    // Steps for n items:  n = 10   n = 100   n = 1000
    // one lookup, O(1):        1        1          1
    // scan, O(n):             10      100       1000
    // halving, O(log n):       4        7         10
    // pairs, O(n squared):    45     4950     499500
    // Space complexity is how the extra memory grows as n grows.
    // pairChecks keeps only checks, i and j, however big n is: O(1) space.
    public long pairChecks(int n) {
        long checks = 0;
        for (int i = 0; i < n; i++) {
            for (int j = ________; j < ________; j++) {
                checks = checks + ________;
            }
        }
        return checks;
    }
}
