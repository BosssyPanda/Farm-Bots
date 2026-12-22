public class Strategy {
    public int ride(int out, int home) {
        Cart red = new Cart();
        red.forward(out);
        red.back(home);
        return red.position();
    }
}
