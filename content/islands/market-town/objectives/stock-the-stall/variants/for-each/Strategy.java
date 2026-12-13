public class Strategy {
    public int total(int[] prices) {
        int sum = 0;
        for (int price : prices) {
            sum += price;
        }
        return sum;
    }

    public int lowest(int[] prices) {
        int lowest = Integer.MAX_VALUE;
        for (int price : prices) {
            lowest = Math.min(lowest, price);
        }
        return lowest;
    }

    public int highest(int[] prices) {
        int highest = Integer.MIN_VALUE;
        for (int price : prices) {
            highest = Math.max(highest, price);
        }
        return highest;
    }
}
