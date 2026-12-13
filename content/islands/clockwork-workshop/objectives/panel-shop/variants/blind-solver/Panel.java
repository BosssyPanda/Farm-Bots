// Build the abstract Panel: area() has no body here, and every panel shares paintCost and bigger.
// paintCost is area() * 3 + 5 (3 coins for each unit of area and a 5-coin setup fee).
// bigger is true when this panel's area is larger than the other panel's area.
public abstract class Panel {
    public abstract int area();

    public int paintCost() {
        return area() * 3 + 5;
    }

    public boolean bigger(Panel other) {
        return area() > other.area();
    }
}
