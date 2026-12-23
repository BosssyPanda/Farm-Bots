public class Strategy {
    public int total(int slope, int intercept, int days) {
        int sum = 0;
        for (int rain = 0; rain < days; rain++) {
            sum = sum + slope * rain + intercept;
        }
        return sum;
    }
}
