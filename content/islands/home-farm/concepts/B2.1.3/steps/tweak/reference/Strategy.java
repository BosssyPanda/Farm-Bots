public class Strategy {
    public int perBasket(int crops, int baskets) {
        try {
            return crops / baskets;
        } catch (/*<edit>*/ArithmeticException/*</edit>*/ e) {
            return 0;
        }
    }
}
