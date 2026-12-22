public class Strategy {
    public int test() {
        Cart red = new Cart();
        Cart blue = new Cart();
        red.forward(3);
        blue.forward(1);
        red.forward(2);
        return red.position();
    }
}
