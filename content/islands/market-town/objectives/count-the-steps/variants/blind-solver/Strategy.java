public class Strategy {
    public long scanChecks(int n) {
        return n;
    }

    public long halvingChecks(int n) {
        long checks = 0;
        int items = n;
        while (items > 0) {
            checks = checks + 1;
            items = items / 2;
        }
        return checks;
    }

    public long pairChecks(int n) {
        long big = n;
        return big * (big - 1) / 2;
    }
}
