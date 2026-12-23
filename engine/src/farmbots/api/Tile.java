package farmbots.api;

/**
 * What one field tile held at the moment it was read, from {@code drone.scan()} or
 * {@code farm.tileAt(x, y)}. It does not change afterwards: read the tile again to see later changes.
 */
public interface Tile {
    /** The crop growing here, or {@code Crop.NONE} when the tile is empty. */
    Crop crop();

    /** True when the crop here can be harvested. An empty tile is never ripe. */
    boolean ripe();

    /**
     * The number on the crop: a berry's sweetness, a petal flower's height, a melon's size (1 to 9). 0 for every other crop
     * and for an empty tile.
     */
    int number();

    /** How wet the soil is. */
    int moisture();
}
