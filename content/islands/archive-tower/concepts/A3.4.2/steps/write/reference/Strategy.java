public class Strategy {
    // totalUpTo returns the total sales from day 0 up to and including day.
    // A warehouse keeps the days in order, so a total is 1 stretch of the history.
    public int totalUpTo(int[] history, int day) {
        int total = 0;
        //<edit>
        for (int i = 0; i <= day; i++) {
            total = total + history[i];
        }
        //</edit>
        return total;
    }
}
