public class Strategy {
    // interpretedRun returns how many lines an interpreter runs before it stops.
    // errorLine is the line with an error, counted from 0, or -1 when there is none.
    public int interpretedRun(int lines, int errorLine) {
        int ran = lines;
        //<edit>
        if (errorLine != -1) {
            ran = errorLine + 1;
        }
        //</edit>
        return ran;
    }
}
