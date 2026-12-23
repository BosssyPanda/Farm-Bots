public class Pond {
    private int water = 9;
    public int draw(int n) {
        water = water - n;
        return water;
    }
}
