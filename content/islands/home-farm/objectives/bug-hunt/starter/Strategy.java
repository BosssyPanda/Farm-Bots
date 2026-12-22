public class Strategy {
    // No drone here. To see a value while it runs:
    // System.out.println(run);
    // Return the length of the longest unbroken run of R (ripe) tiles in the row; U is unripe.
    // longestRun("URRUR") is 2, and longestRun("UUU") is 0.
    // This code has two bugs. Find them and fix them.
    public int longestRun(String row) {
        int best = 0;
        int run = 0;
        for (int i = 1; i < row.length(); i++) {
            if (row.charAt(i) == 'R') {
                run = run + 1;
            } else {
                if (run > best) {
                    best = run;
                }
                run = 0;
            }
        }
        return best;
    }
}
