public abstract class Panel {
    public abstract int area();
    public boolean bigger(Panel other) {
        return area() /*<edit>*/>=/*</edit>*/ other.area();
    }
}
