public class Strategy {
    public int buy(int[] shop, int price, int amount) {
        if (shop[0] < price || shop[1] < amount) {
            return shop[0];
        }
        shop[0] = shop[0] - price;
        shop[1] = shop[1] - amount;
        return shop[0];
    }
}
