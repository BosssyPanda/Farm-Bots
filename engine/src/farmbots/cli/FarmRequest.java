package farmbots.cli;

import farmbots.api.Crop;
import farmbots.core.FarmSetup;
import farmbots.core.Limits;
import farmbots.core.Plot;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * What a farm request's {@code save} holds (farm mode): the player's own farm and what they have unlocked.
 *
 * <pre>
 * {"farm":{"tick","width","height","tiles":[{"crop":null|"WHEAT"|...,"plantedAt","growth","moisture"}, ...]},
 *  "unlocks":["crop:corn","machine:row-cart","feature:java.arraylist", ...]}
 * </pre>
 *
 * Every key is required and no other key is allowed. tiles is row by row, width x height of them, in the shape of the
 * save's farm group (lib/save/types.ts FarmTile); a farm is 1 to 12 columns and 1 to 8 rows (the real sizes are 6 x 4,
 * 8 x 6, 10 x 8 and 12 x 8). An empty tile has crop null and growth 0. A crop's growth is 0 up to twice its grow ticks
 * (half ticks).
 */
record FarmRequest(Plot plot, Set<String> features) {
    private static final List<String> KEYS = List.of("farm", "unlocks");
    private static final List<String> FARM_KEYS = List.of("tick", "width", "height", "tiles");
    private static final List<String> TILE_KEYS = List.of("crop", "plantedAt", "growth", "moisture");
    private static final List<String> UNLOCK_KINDS = List.of("feature:", "command:", "crop:", "machine:");
    private static final String FEATURE_PREFIX = "feature:";

    static FarmRequest of(Map<?, ?> save, Map<String, String> challenges) throws RequestException {
        if (save == null) {
            throw new RequestException("a farm request carries save: the farm and the unlocks");
        }
        keys(save, KEYS, "save");
        Map<?, ?> farm = object(save.get("farm"), "save.farm");
        keys(farm, FARM_KEYS, "save.farm");
        int tick = integer(farm.get("tick"), "save.farm.tick", 0, Limits.FARM_MAX_CLOCK);
        int width = integer(farm.get("width"), "save.farm.width", Limits.FARM_MIN_WIDTH, Limits.FARM_MAX_WIDTH);
        int height = integer(farm.get("height"), "save.farm.height", 1, Limits.FARM_MAX_HEIGHT);
        if (!(farm.get("tiles") instanceof List<?> tiles) || tiles.size() != width * height) {
            throw new RequestException("save.farm.tiles must hold width x height (" + width * height + ") tiles");
        }
        Plot plot = Plot.of(width, height);
        int[] growth = new int[width * height];
        int[] numbers = new int[width * height];
        for (int i = 0; i < tiles.size(); i++) {
            String where = "save.farm.tiles[" + i + "]";
            Map<?, ?> tile = object(tiles.get(i), where);
            keys(tile, TILE_KEYS, where, "number");
            int x = i % width;
            int y = i / width;
            plot = plot.withMoisture(x, y, integer(tile.get("moisture"), where + ".moisture", 0, Limits.MAX_MOISTURE));
            int planted = integer(tile.get("plantedAt"), where + ".plantedAt", -Limits.FARM_MAX_CLOCK, Limits.FARM_MAX_CLOCK);
            int grown = integer(tile.get("growth"), where + ".growth", 0, Integer.MAX_VALUE);
            Object name = tile.get("crop");
            if (name == null) {
                if (grown != 0) {
                    throw new RequestException(where + " is empty, so its growth must be 0");
                }
                continue;
            }
            Crop crop = crop(name, where + ".crop");
            if (grown > 2 * crop.growTicks()) {
                throw new RequestException(where + ".growth is at most " + 2 * crop.growTicks() + " for " + crop);
            }
            plot = plot.withFarmCrop(x, y, crop, planted);
            growth[i] = grown;
            numbers[i] = tile.containsKey("number") ? integer(tile.get("number"), where + ".number", 0, 9) : 0;
        }
        Set<String> unlocks = unlocks(save.get("unlocks"));
        Set<String> features = new HashSet<>();
        for (String id : unlocks) {
            if (id.startsWith(FEATURE_PREFIX)) {
                features.add(id.substring(FEATURE_PREFIX.length()));
            }
        }
        int[] prices = new int[Limits.BOARD_SIZE];
        int shift = seasonShift(tick);
        for (int p = 0; p < prices.length; p++) {
            prices[p] = 3 * p + 1 + shift;
        }
        plot = plot.withLedger(prices);
        return new FarmRequest(plot.withFarm(new FarmSetup(tick, growth, unlocks, challenges, numbers)), Set.copyOf(features));
    }

    /** The Price Board's prices rise by 3 from entry to entry and start 0 to 3 higher in each season (the season's strip length minus 2). */
    private static int seasonShift(int tick) {
        return FarmSetup.seasonLengthAt(tick) - Limits.SEASON_BASE_LENGTH;
    }

    private static Set<String> unlocks(Object value) throws RequestException {
        if (!(value instanceof List<?> list) || list.size() > Limits.MAX_FARM_UNLOCKS) {
            throw new RequestException("save.unlocks must be an array of at most " + Limits.MAX_FARM_UNLOCKS + " ids");
        }
        List<String> ids = new ArrayList<>();
        for (Object entry : list) {
            if (!(entry instanceof String id) || !validId(id)) {
                throw new RequestException("save.unlocks holds an id that is not feature:, command:, crop: or machine: and a name");
            }
            ids.add(id);
        }
        return Set.copyOf(ids);
    }

    /** feature:, command:, crop: or machine: and then 1 to 64 of letters, digits, dot, underscore and hyphen. */
    private static boolean validId(String id) {
        for (String kind : UNLOCK_KINDS) {
            if (id.startsWith(kind)) {
                String name = id.substring(kind.length());
                return name.length() >= 1 && name.length() <= 64 && name.chars().allMatch(c -> Character.isLetterOrDigit(c) && c < 128 || c == '.' || c == '_' || c == '-');
            }
        }
        return false;
    }

    private static Crop crop(Object value, String where) throws RequestException {
        if (value instanceof String name) {
            for (Crop crop : Crop.values()) {
                if (crop != Crop.NONE && crop.name().equals(name)) {
                    return crop;
                }
            }
        }
        throw new RequestException(where + " must be null or a crop such as \"WHEAT\"");
    }

    private static Map<?, ?> object(Object value, String what) throws RequestException {
        if (!(value instanceof Map)) {
            throw new RequestException(what + " must be a JSON object");
        }
        return (Map<?, ?>) value;
    }

    private static void keys(Map<?, ?> fields, List<String> allowed, String what, String... optional) throws RequestException {
        for (Object key : fields.keySet()) {
            if (!allowed.contains(key) && !List.of(optional).contains(key)) {
                throw new RequestException("unknown key in " + what);
            }
        }
        for (String key : allowed) {
            if (!fields.containsKey(key)) {
                throw new RequestException("missing key \"" + key + "\" in " + what);
            }
        }
    }

    private static int integer(Object value, String what, int min, int max) throws RequestException {
        if (!(value instanceof Long number) || number < min || number > max) {
            throw new RequestException(what + " must be a whole number from " + min + " to " + max);
        }
        return number.intValue();
    }
}
