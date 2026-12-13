public class Strategy {
    public int lastRun(String row) {
        int run = 0;
        for (int i = 0; i < row.length(); i++) {
            if (row.substring(i, i + 1).equals("R")) {
                run = run + 1;
            } else {
                //<edit>
                run = 0;
                //</edit>
            }
        }
        return run;
    }
}
