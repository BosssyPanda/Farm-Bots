package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.Tile;
import java.util.Objects;

/** An immutable reading of one tile (blueprint A2). Player code receives it as a Tile and cannot construct one. */
public final class TileImpl implements Tile {
    private final Crop crop;
    private final boolean ripe;
    private final int moisture;

    public TileImpl(Crop crop, boolean ripe, int moisture) {
        this.crop = Objects.requireNonNull(crop, "crop");
        this.ripe = ripe;
        this.moisture = moisture;
    }

    @Override
    public Crop crop() {
        return crop;
    }

    @Override
    public boolean ripe() {
        return ripe;
    }

    @Override
    public int moisture() {
        return moisture;
    }
}
