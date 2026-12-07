package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.Tile;
import java.util.Objects;

/**
 * An immutable reading of one tile (blueprint A2). Player code receives it as a Tile and cannot construct
 * one. Its methods make no call, so a StackOverflowError cannot strike inside them and they need no
 * handler (step 3 review outcome A2): it strikes on entry, in the caller, before anything here runs.
 */
public final class TileImpl implements Tile {
    private static final String NAME = "Tile";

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

    /** The API type's name: no engine class name and no identity hash reach player output (outcome C1). */
    @Override
    public String toString() {
        return NAME;
    }
}
