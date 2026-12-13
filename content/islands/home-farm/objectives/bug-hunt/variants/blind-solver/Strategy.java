public class Strategy {
    public int longestRun(String row) {
        int best = 0;
        int run = 0;
        for (int i = 0; i < row.length(); i++) {
            if (row.charAt(i) == 'R') {
                run = run + 1;
            } else {
                if (run > best) {
                    best = run;
                }
                run = 0;
            }
        }
        if (run > best) {
            best = run;
        }
        return best;
    }
}
