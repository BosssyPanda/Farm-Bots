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
    /** The crop pays nothing: a berry that is not higher than every berry west of it, a second petal flower, a melon out of order. */
    static final String UNPAID = "unpaid";
    /** A group of touching gourds that was harvested whole: each gourd pays double. */
    static final String GROUP = "group";

    /** One harvested crop: the clock after the harvest, the tile, the crop, and the bonus rule or null. */
    record Harvest(int tick, int x, int y, Crop crop, String bonus, int plus) {
    }

    /** A payment that is not a crop or a pack: the silo, the price board, the crate stacker. count is what the browser pays for. */
    record Deal(int tick, String what, int count) {
    }

    /** One Packing Press pack call that made packs. */
    record Packed(int tick, int crops, int packs) {
    }

    private final int width;
    private final int height;
    private final Crop[] crops;
    private final int[] moisture;
    private final int[] growth;
    private final int[] numbers;
    private final Set<String> unlocks;
    private final Map<String, String> challenges;
    private final List<Harvest> harvests = new ArrayList<>();
    private final List<Packed> packed = new ArrayList<>();
    /** Crops harvested and not yet packed. */
    private int unpacked;
    private int pulsesLeft = Limits.POST_PULSES;
    /** Petal flowers: whether the row's tallest has been paid this run. */
    private final boolean[] rowPaid;
    /** Melons: the biggest melon harvested in the row this run. */
    private final int[] melonMax;
    private final int[][] berryRow;
    private final List<Deal> deals = new ArrayList<>();
    /** Gourds: the group each gourd belongs to this run (0: none yet), the gourds of each group still standing, and the events of its harvested ones. */
    private final Map<Integer, Integer> groupOf = new java.util.HashMap<>();
    private final Map<Integer, java.util.Set<Integer>> remaining = new java.util.HashMap<>();
    private final Map<Integer, List<Integer>> groupEvents = new java.util.HashMap<>();
    private int groups;
    private int harvestedCount;
    /** The silo's bins, or null until the program asks for the silo. */
    private int[] bins;
    /** The crates the truck has had in turn, and the next crate it wants; the belt. */
    private int crates;
    private int nextCrate = 1;
    private boolean sold;

    Living(FarmSetup setup, int width, int height, Crop[] crops, int[] moisture) {
        this.width = width;
        this.height = height;
        this.crops = crops;
        this.moisture = moisture;
        this.growth = setup.growth();
        this.numbers = setup.numbers();
        this.rowPaid = new boolean[height];
        this.melonMax = new int[height];
        this.berryRow = new int[height][];
        this.unlocks = setup.unlocks();
        this.challenges = setup.challenges();
    }

    /** The strip length of the season the farm clock is in: 2, 3, 4, 5, 2, ... a new one every 600 ticks. */
    static int seasonLengthAt(int farmTick) {
        return Limits.SEASON_BASE_LENGTH + farmTick / Limits.SEASON_TICKS % Limits.SEASON_LENGTHS;
    }

    /** The strip length of the season the farm clock is in right now: a run that crosses a multiple of 600 changes season. */
    int seasonLength(int farmTick) {
        return seasonLengthAt(farmTick);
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

    /** A crop was planted on tile i at the farm clock: its growth starts at 0 and a berry, petal flower or melon gets its number. */
    void planted(int i, int x, int y, int farmTick, Crop crop) {
        growth[i] = 0;
        // Berry, petal flower and melon rows are judged per planting: a new planting starts the row's judging again.
        if (crop == Crop.BERRY) {
            berryRow[y] = null;
        } else if (crop == Crop.PETAL) {
            rowPaid[y] = false;
        } else if (crop == Crop.MELON) {
            melonMax[y] = 0;
        }
        // A gourd planted on a tile of a former group is a new gourd.
        groupOf.remove(i);
        numbers[i] = crop == Crop.BERRY || crop == Crop.PETAL || crop == Crop.MELON
                ? 1 + Math.floorMod(x * 7 + y * 13 + farmTick * 3 + crop.ordinal() * 5, 9) : 0;
    }

    void swap(int a, int b) {
        int g = growth[a];
        growth[a] = growth[b];
        growth[b] = g;
        int n = numbers[a];
        numbers[a] = numbers[b];
        numbers[b] = n;
    }

    int number(int i) {
        return numbers[i];
    }

    void cleared(int i) {
        growth[i] = 0;
        numbers[i] = 0;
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

    /** One tick of the farm clock for row y alone (a Tractor's row catching up with the slowest tractor). */
    void tickRow(int y, int farmTick) {
        for (int i = y * width; i < (y + 1) * width; i++) {
            Crop crop = crops[i];
            if (crop != Crop.NONE) {
                int wet = moisture[i];
                int rate = wet >= Limits.MOIST_ENOUGH ? 2 : 1;
                if (crop == Crop.CARROT && wet > Limits.CARROT_TOO_WET) {
                    rate = 1;
                }
                growth[i] = Math.min(2 * crop.growTicks(), growth[i] + rate);
            }
        }
        if (farmTick % Limits.MOISTURE_DECAY_EVERY == 0) {
            for (int i = y * width; i < (y + 1) * width; i++) {
                if (moisture[i] > 0) {
                    moisture[i]--;
                }
            }
        }
    }

    /** A copy of the per-tile growth and numbers, to rewind the world to (Tractor Bench). */
    int[][] snapshot() {
        return new int[][] {growth.clone(), numbers.clone()};
    }

    /** Takes tile i's growth and number from a snapshot. */
    void takeTile(int[][] state, int i) {
        growth[i] = state[0][i];
        numbers[i] = state[1][i];
    }

    void restore(int[][] state) {
        System.arraycopy(state[0], 0, growth, 0, growth.length);
        System.arraycopy(state[1], 0, numbers, 0, numbers.length);
    }

    /** Turns the harvests of events from..to (exclusive) into unpaid ones: a Tractor that stopped on a mistake. */
    void unpay(int from, int to) {
        for (int i = from; i < to && i < harvests.size(); i++) {
            Harvest old = harvests.get(i);
            harvests.set(i, new Harvest(old.tick(), old.x(), old.y(), old.crop(), UNPAID, 0));
        }
    }

    int harvestEvents() {
        return harvests.size();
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
    String bonusFor(int x, int y, int farmTick) {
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
        int here = numbers[y * width + x];
        if (crop == Crop.BERRY) {
            if (berryRow[y] == null) {
                // The row as it stood when its first berry was harvested: skipping a berry must not change what the others pay.
                berryRow[y] = new int[width];
                for (int column = 0; column < width; column++) {
                    int i = y * width + column;
                    berryRow[y][column] = crops[i] == Crop.BERRY ? numbers[i] : (column == x ? here : 0);
                }
            }
            for (int column = 0; column < x; column++) {
                if (berryRow[y][column] >= here) {
                    return UNPAID;
                }
            }
            return null;
        }
        if (crop == Crop.PETAL) {
            if (rowPaid[y]) {
                return UNPAID;
            }
            for (int column = 0; column < width; column++) {
                int i = y * width + column;
                if (crops[i] == Crop.PETAL && (numbers[i] > here || numbers[i] == here && column < x)) {
                    return UNPAID;
                }
            }
            rowPaid[y] = true;
            return null;
        }
        if (crop == Crop.MELON) {
            if (here > melonMax[y]) {
                melonMax[y] = here;
                return null;
            }
            return UNPAID;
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
            return to - from + 1 == seasonLengthAt(farmTick) ? STRIP : null;
        }
        return null;
    }

    private boolean isRipeSunflower(int i) {
        return crops[i] == Crop.SUNFLOWER && ripe(i);
    }

    /** The harvest of the crop that stood on (x, y), already cleared: its event, the clover plus, and a gourd group's completion. */
    void harvested(int tick, int x, int y, Crop crop, String bonus, int index) {
        int plus = 0;
        if (crop != Crop.CLOVER && !UNPAID.equals(bonus)) {
            plus = clover(x - 1, y) + clover(x + 1, y) + clover(x, y - 1) + clover(x, y + 1);
        }
        if (crop == Crop.GOURD) {
            gourd(index, x, y, tick);
        }
        if (harvests.size() < Limits.MAX_FARM_EVENTS) {
            harvests.add(new Harvest(tick, x, y, crop, bonus, plus));
        }
        if (crop == Crop.GOURD && groupOf.containsKey(index)) {
            groupEvents.get(groupOf.get(index)).add(harvests.size() - 1);
            completeGroup(groupOf.get(index), index);
            groupOf.remove(index);
        }
        unpacked++;
        harvestedCount++;
    }

    private int clover(int x, int y) {
        return x >= 0 && x < width && y >= 0 && y < height && crops[y * width + x] == Crop.CLOVER ? 1 : 0;
    }

    /** The first gourd of a touching group harvested this run fixes the group: every standing gourd it touches, and those they touch. */
    private void gourd(int index, int x, int y, int tick) {
        if (groupOf.containsKey(index)) {
            return;
        }
        java.util.Set<Integer> members = new java.util.TreeSet<>();
        java.util.ArrayDeque<Integer> open = new java.util.ArrayDeque<>();
        members.add(index);
        open.add(index);
        while (!open.isEmpty()) {
            int at = open.poll();
            int ax = at % width;
            int ay = at / width;
            int[][] around = {{ax - 1, ay}, {ax + 1, ay}, {ax, ay - 1}, {ax, ay + 1}};
            for (int[] next : around) {
                if (next[0] >= 0 && next[0] < width && next[1] >= 0 && next[1] < height) {
                    int n = next[1] * width + next[0];
                    if (crops[n] == Crop.GOURD && members.add(n)) {
                        open.add(n);
                    }
                }
            }
        }
        if (members.size() > 1) {
            groups++;
            for (int member : members) {
                groupOf.put(member, groups);
            }
            remaining.put(groups, members);
            groupEvents.put(groups, new ArrayList<>());
        }
    }

    private void completeGroup(int group, int index) {
        java.util.Set<Integer> left = remaining.get(group);
        left.remove(index);
        if (left.isEmpty()) {
            for (int event : groupEvents.get(group)) {
                Harvest old = harvests.get(event);
                harvests.set(event, new Harvest(old.tick(), old.x(), old.y(), old.crop(), GROUP, old.plus()));
            }
        }
    }

    List<Deal> deals() {
        return List.copyOf(deals);
    }

    int harvestedCount() {
        return harvestedCount;
    }

    int[] bins() {
        if (bins == null) {
            bins = new int[Limits.SILO_BINS];
        }
        return bins;
    }

    /** What the silo keeps when the run ends: the crops in the bins up to 10 each, never more than were harvested; 0 when it was never used. */
    int siloKept() {
        if (bins == null) {
            return 0;
        }
        int kept = 0;
        for (int bin : bins) {
            kept += Math.max(0, Math.min(bin, Limits.SILO_BIN_SIZE));
        }
        return Math.min(kept, harvestedCount);
    }

    /** The Price Board's sale: the deal is made once per run. */
    boolean sellAtBoard(int tick, int probes, int[] prices, int i) {
        boolean first = prices[i] >= Limits.BOARD_TARGET && (i == 0 || prices[i - 1] < Limits.BOARD_TARGET);
        if (!first || sold) {
            return false;
        }
        sold = true;
        deals.add(new Deal(tick, "board", probes));
        return true;
    }

    /** A crate reaches the truck: in turn it counts. */
    void delivered(int crate) {
        if (crate == nextCrate && crate <= Limits.BELT_CRATES) {
            nextCrate++;
            crates++;
        }
    }

    int cratesInTurn() {
        return crates;
    }

    /**
     * The belt: the crates 1 to 6 mixed by the season and the clock at the start of the run, always in an order a stack can
     * put right (push every crate, pop whenever the top is the crate the truck wants), so the lesson's idea always earns.
     */
    int[] belt(int startTick) {
        long seed = startTick / Limits.SEASON_TICKS * 2654435761L + 12345;
        for (int attempt = 0; attempt < 200; attempt++) {
            int[] belt = new int[Limits.BELT_CRATES];
            for (int i = 0; i < belt.length; i++) {
                belt[i] = i + 1;
            }
            for (int i = belt.length - 1; i > 0; i--) {
                seed = seed * 6364136223846793005L + 1442695040888963407L;
                int j = (int) Math.floorMod(seed >>> 33, (long) (i + 1));
                int held = belt[i];
                belt[i] = belt[j];
                belt[j] = held;
            }
            if (stackSortable(belt)) {
                return belt;
            }
        }
        return new int[] {1, 2, 3, 4, 5, 6};
    }

    private static boolean stackSortable(int[] belt) {
        java.util.ArrayDeque<Integer> stack = new java.util.ArrayDeque<>();
        int next = 1;
        for (int crate : belt) {
            stack.push(crate);
            while (!stack.isEmpty() && stack.peek() == next) {
                stack.pop();
                next++;
            }
        }
        return next == belt.length + 1;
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
        List<Harvest> sorted = new ArrayList<>(harvests);
        sorted.sort(java.util.Comparator.comparingInt(Harvest::tick));
        return List.copyOf(sorted);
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
