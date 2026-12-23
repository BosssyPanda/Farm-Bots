public class Strategy {
    // The line is harvest = slope * rain + intercept. Here rain is nextRain.
    // r squared, from 0 to 1, says how much of the ups and downs in harvest the line explains.
    // Far outside the data a line can predict nonsense, such as a negative harvest.
    public int predict(int slope, int intercept, int nextRain) {
        //<edit>
        return intercept + nextRain * slope;
        //</edit>
    }
}
