// Build a RectPanel: a panel with a width and a height. Its area is width * height.
public class RectPanel extends Panel {
    private int width;
    private int height;

    public RectPanel(int width, int height) {
        this.width = width;
        this.height = height;
    }

    @Override
    public int area() {
        return width * height;
    }
}
