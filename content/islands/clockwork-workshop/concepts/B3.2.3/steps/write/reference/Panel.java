public abstract class Panel {
    public abstract int area();
    public int paintCost() {
        return area() * 3 + 5;
    }
}
