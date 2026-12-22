public class Cart {
    private int position;
    public void forward(int steps) {
        position = position + steps;
    }
    public void back(int steps) {
        //<edit>
        position = position + steps;
        //</edit>
        if (position < 0) {
            position = 0;
        }
    }
    public int position() {
        return position;
    }
}
