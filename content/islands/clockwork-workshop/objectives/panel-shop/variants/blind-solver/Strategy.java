// The farm calls this file. You do not change it.
public class Strategy {
    // Kind 0 is a rectangle of the given width and height. Kind 1 is a square whose side is first; second is not used.
    // Return the paint cost of that panel. cost(1, 3, 99) is the cost of a square with side 3: 3 * 3 * 3 + 5 = 32.
    public int cost(int kind, int first, int second) {
        Panel panel;
        if (kind == 0) {
            panel = new RectPanel(first, second);
        } else {
            panel = new SquarePanel(first);
        }
        return panel.paintCost();
    }

    // Is a rectangle with this width and height larger in area than a square with this side?
    // firstBigger(5, 4, 4) is true: 20 is more than 16.
    public boolean firstBigger(int width, int height, int side) {
        Panel rect = new RectPanel(width, height);
        Panel square = new SquarePanel(side);
        return rect.bigger(square);
    }
}
