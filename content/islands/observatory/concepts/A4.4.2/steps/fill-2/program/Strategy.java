public class Strategy {
    public int priceSpread(int[] price) {
        int high = price[0];
        int low = price[0];
        for (int i = 1; i < price.length; i++) {
            high = Math.________(high, price[i]);
            low = Math.________(low, price[i]);
        }
        return high - low;
    }
}
