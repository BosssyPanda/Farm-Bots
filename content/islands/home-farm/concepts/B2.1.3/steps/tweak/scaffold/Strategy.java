public class Strategy {
    public int perBasket(int crops, int baskets) {
        try {
            return crops / baskets;
        } catch (/*<edit>*/NumberFormatException/*</edit>*/ e) {
            return 0;
        }
    }
}
