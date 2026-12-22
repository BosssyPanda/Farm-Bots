public class Strategy {
    public int count(int times) {
        Cart red = new Cart();
        for (int i = 0; i < times; i++) {
            red.forward(5);
        }
        return red.moves();
    }
}
