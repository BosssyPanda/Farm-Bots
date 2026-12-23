package farmbots.core;

import farmbots.api.Crop;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * The living world of the player's own farm (farm mode). An ordinary plot (a challenge, a step, the free plot) has
 * none of this: its moisture never changes and a crop is ripe a fixed number of ticks after it was planted, exactly
 * as before. Here, tick by tick of the farm clock:
 * <ul>
 *   <li>every crop grows: 2 half ticks a tick on soil with moisture {@value Limits#MOIST_ENOUGH} or more, 1 on drier
 *       soil; a carrot on soil wetter than {@value Limits#CARROT_TOO_WET} grows 1 as well; a crop is ripe once it has
 *       2 half ticks for every tick of its grow time and stays ripe;</li>
 *   <li>then, whenever the clock reaches a multiple of {@value Limits#MOISTURE_DECAY_EVERY}, every tile's moisture falls by 1.</li>
 * </ul>
 * It shares the world's arrays, so FarmWorld and this class always agree. It also keeps what the browser needs to pay for
 * the run: one event per harvested crop with the bonus rule that applied, and one per pack the Packing Press made.
 */
final class Living {
    /** The bonus rule that applied to a harvest; its coins are the browser's (lib/game/farmPay.ts). */
    static final String CHECKERBOARD = "checkerboard";
    static final String ROW = "row";
    static final String STRIP = "strip";

    /** One harvested crop: the clock after the harvest, the tile, the crop, and the bonus rule or null. */
    record Harvest(int tick, int x, int y, Crop crop, String bonus) {
    }

    /** One Packing Press pack call that made packs. */
    record Packed(int tick, int crops, int packs) {
    }

    private final int width;
    private final int height;
    private final Crop[] crops;
    private final int[] moisture;
    private final int[] growth;
    private final Set<String> unlocks;
    private final Map<String, String> challenges;
    private final int seasonLength;
    private final List<Harvest> harvests = new ArrayList<>();
    private final List<Packed> packed = new ArrayList<>();
    /** Crops harvested and not yet packed. */
    private int unpacked;
    private int pulsesLeft = Limits.POST_PULSES;

    Living(FarmSetup setup, int width, int height, Crop[] crops, int[] moisture) {
        this.width = width;
        this.height = height;
        this.crops = crops;
        this.moisture = moisture;
        this.growth = setup.growth();
        this.unlocks = setup.unlocks();
        this.challenges = setup.challenges();
        this.seasonLength = seasonLengthAt(setup.tick());
    }

    /** The strip length of the season the farm clock is in: 2, 3, 4, 5, 2, ... a new one every 600 ticks. */
    static int seasonLengthAt(int farmTick) {
        return Limits.SEASON_BASE_LENGTH + farmTick / Limits.SEASON_TICKS % Limits.SEASON_LENGTHS;
    }

    int seasonLength() {
        return seasonLength;
    }

    boolean isUnlocked(String id) {
        return unlocks.contains(id);
    }

    /**
     * The one plain line of a locked crop or machine: "Corn opens with the challenge Valve Check." when the content
     * names the challenge, else the unlock id with "is not unlocked yet."
     */
    String lockLine(String id) {
        String challenge = challenges.get(id);
        if (challenge == null) {
            return id + " is not unlocked yet.";
        }
        StringBuilder thing = new StringBuilder();
        for (String word : id.substring(id.indexOf(':') + 1).split("-")) {
            thing.append(thing.length() == 0 ? "" : " ").append(word.substring(0, 1).toUpperCase(Locale.ROOT)).append(word.substring(1));
        }
        return thing + " opens with the challenge " + challenge + ".";
    }

    boolean ripe(int i) {
        return crops[i] != Crop.NONE && growth[i] >= 2 * crops[i].growTicks();
    }

    int growth(int i) {
        return growth[i];
    }

    void planted(int i) {
        growth[i] = 0;
    }

    void cleared(int i) {
        growth[i] = 0;
    }

    /** One tick of the farm clock has passed: growth with today's moisture, then the moisture falls on every 10th tick. */
    void tick(int farmTick) {
        for (int i = 0; i < crops.length; i++) {
            Crop crop = crops[i];
            if (crop == Crop.NONE) {
                continue;
            }
            int wet = moisture[i];
            int rate = wet >= Limits.MOIST_ENOUGH ? 2 : 1;
            if (crop == Crop.CARROT && wet > Limits.CARROT_TOO_WET) {
                rate = 1;
            }
            growth[i] = Math.min(2 * crop.growTicks(), growth[i] + rate);
        }
        if (farmTick % Limits.MOISTURE_DECAY_EVERY == 0) {
            for (int i = 0; i < moisture.length; i++) {
                if (moisture[i] > 0) {
                    moisture[i]--;
                }
            }
        }
    }

    /** The moisture after one watering: +40 up to 100; 70 or more wastes the water. */
    static int watered(int moisture) {
        return moisture >= Limits.WASTE_MOISTURE ? moisture : Math.min(Limits.MAX_MOISTURE, moisture + Limits.WATER_AMOUNT);
    }

    /**
     * The bonus rule the harvest of the ripe crop on (x, y) earns, or null. Asked before the tile is cleared:
     * corn on a tile where (x + y) % 2 == 0 counts double; a pumpkin harvested while every tile of its row holds a ripe
     * pumpkin earns the row bonus; a sunflower harvested while the strip of ripe sunflowers it stands in (as far as it
     * reaches east and west) is exactly the season's length earns the strip bonus.
     */
    String bonusFor(int x, int y) {
        Crop crop = crops[y * width + x];
        if (crop == Crop.CORN && (x + y) % 2 == 0) {
            return CHECKERBOARD;
        }
        if (crop == Crop.PUMPKIN) {
            for (int column = 0; column < width; column++) {
                int i = y * width + column;
                if (crops[i] != Crop.PUMPKIN || !ripe(i)) {
                    return null;
                }
            }
            return ROW;
        }
        if (crop == Crop.SUNFLOWER) {
            int from = x;
            while (from > 0 && isRipeSunflower(y * width + from - 1)) {
                from--;
            }
            int to = x;
            while (to + 1 < width && isRipeSunflower(y * width + to + 1)) {
                to++;
            }
            return to - from + 1 == seasonLength ? STRIP : null;
        }
        return null;
    }

    private boolean isRipeSunflower(int i) {
        return crops[i] == Crop.SUNFLOWER && ripe(i);
    }

    void harvested(int tick, int x, int y, Crop crop, String bonus) {
        if (harvests.size() < Limits.MAX_FARM_EVENTS) {
            harvests.add(new Harvest(tick, x, y, crop, bonus));
        }
        unpacked++;
    }

    int unpacked() {
        return unpacked;
    }

    void packed(int tick, int crops, int packs) {
        unpacked -= packs * Limits.PACK_SIZE;
        if (packed.size() < Limits.MAX_FARM_EVENTS) {
            packed.add(new Packed(tick, crops, packs));
        }
    }

    int pulsesLeft() {
        return pulsesLeft;
    }

    void takePulse() {
        pulsesLeft--;
    }

    List<Harvest> harvests() {
        return List.copyOf(harvests);
    }

    List<Packed> packedEvents() {
        return List.copyOf(packed);
    }

    int width() {
        return width;
    }

    int height() {
        return height;
    }
}
