public class Patch extends Plot {
    private int side;
    public Patch(int side) {
        this.side = side;
    }
    @Override
    public int ________() {
        return side * side;
    }
}
