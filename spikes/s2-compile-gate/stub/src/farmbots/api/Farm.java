package farmbots.api;

/** A rectangular field of tiles. Only the drone (same package) can change what grows on it. */
public final class Farm {
    private final int width;
    private final int height;
    private final boolean[][] planted;

    public Farm(int width, int height) {
        if (width < 1 || height < 1) {
            throw new IllegalArgumentException("a farm needs at least 1x1 tiles, got " + width + "x" + height);
        }
        this.width = width;
        this.height = height;
        this.planted = new boolean[height][width];
    }

    public int width() {
        return width;
    }

    public int height() {
        return height;
    }

    public boolean isPlanted(int x, int y) {
        return planted[y][x];
    }

    void plant(int x, int y) {
        planted[y][x] = true;
    }

    /** Clears the tile and reports whether something was growing there. */
    boolean harvest(int x, int y) {
        boolean grown = planted[y][x];
        planted[y][x] = false;
        return grown;
    }
}
