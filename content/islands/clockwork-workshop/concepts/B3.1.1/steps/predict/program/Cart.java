public class Cart {
    private int position;
    public void forward(int steps) {
        position = position + steps;
    }
    public int position() {
        return position;
    }
}
