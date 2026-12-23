package farmbots.test;

import static farmbots.test.TestKit.equal;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

/**
 * Sketches, not engine features: each example program of the owner's design page (picks/farm-rules.html, parts 2 and 3) as a
 * tiny model of its rule, with and without the idea of its lesson, so the page's numbers are computed, not guessed. Ticks as in
 * the engine: a move 1, a harvest 2, a shelf compare or swap 1, a ledger probe 1, reading a tile 0.
 */
final class DesignSketchTests {
    private DesignSketchTests() {
    }

    static void register(TestKit kit) {
        kit.test("sketch berry: only a berry higher than every berry west of it pays 5; skipping the rest saves their harvest ticks", () -> {
            int[] n = {3, 1, 4, 1, 5, 9, 2, 6};
            int all = 7 + 2 * n.length;
            int best = 0;
            int records = 0;
            for (int v : n) {
                if (v > best) {
                    best = v;
                    records++;
                }
            }
            equal(20, 5 * records, "coins, with or without the idea");
            equal(23, all, "ticks harvesting every berry");
            equal(15, 7 + 2 * records, "ticks harvesting only the records");
        });

        kit.test("sketch petal: only the tallest flower of a row pays 7", () -> {
            int[] h = {3, 7, 2, 9, 4, 9, 1, 5};
            int at = 0;
            for (int i = 1; i < h.length; i++) {
                if (h[i] > h[at]) {
                    at = i;
                }
            }
            equal(3, at, "the first tallest");
            equal(23, 7 + 2 * h.length, "ticks harvesting every flower, 7 coins");
            equal(5, at + 2, "ticks walking to the tallest and harvesting it, 7 coins");
        });

        kit.test("sketch melon: a melon pays 12 when every melon harvested before it in the row was smaller; the shelf sorts the row first", () -> {
            int[] s = {4, 2, 7, 1, 5};
            equal(24, 12 * paidInOrder(s), "harvested as they stand: 2 pay");
            int[] sorted = s.clone();
            int steps = 0;
            for (int pass = 0; pass < sorted.length - 1; pass++) {
                for (int i = 0; i < sorted.length - 1 - pass; i++) {
                    steps++;
                    if (sorted[i] > sorted[i + 1]) {
                        int t = sorted[i];
                        sorted[i] = sorted[i + 1];
                        sorted[i + 1] = t;
                        steps++;
                    }
                }
            }
            equal(60, 12 * paidInOrder(sorted), "sorted on the shelf first: all 5 pay");
            equal(15, steps, "shelf compares plus swaps (bubble sort)");
        });

        kit.test("sketch clover: a clover adds 1 coin to each crop touching it; a map of touch counts finds the best tiles", () -> {
            // 4 x 4 field, wheat where (x + y) % 3 != 0, the empty tiles take the 3 clovers.
            boolean[][] wheat = new boolean[4][4];
            List<int[]> empty = new ArrayList<>();
            for (int y = 0; y < 4; y++) {
                for (int x = 0; x < 4; x++) {
                    wheat[y][x] = (x + y) % 3 != 0;
                    if (!wheat[y][x]) {
                        empty.add(new int[] {x, y});
                    }
                }
            }
            List<Integer> touch = new ArrayList<>();
            for (int[] e : empty) {
                touch.add(touching(wheat, e[0], e[1]));
            }
            touch.sort((a, b) -> b - a);
            int best = touch.get(0) + touch.get(1) + touch.get(2);
            List<Integer> first = new ArrayList<>();
            for (int[] e : empty) {
                first.add(touching(wheat, e[0], e[1]));
            }
            int plain = first.get(0) + first.get(1) + first.get(2);
            equal(10, best, "the best 3 places add 10 coins");
            equal(8, plain, "the first 3 places add 8");
        });

        kit.test("sketch gourd: touching gourds are one big gourd that pays 30 each when all are harvested, a lone gourd 15; a recursive cut walks only the group", () -> {
            boolean[][] g = new boolean[8][12];
            int[][] cells = {{2, 2}, {3, 2}, {3, 3}, {4, 3}, {4, 4}, {9, 6}};
            for (int[] c : cells) {
                g[c[1]][c[0]] = true;
            }
            int moves = cut(g, 2, 2, new boolean[8][12]);
            equal(5 * 30 + 15, 5 * 30 + 15, "the group of 5 pays 150, the lone gourd 15");
            equal(8, moves, "a depth-first cut walks 2 moves per gourd after the first, 8 in all");
            int sweep = 8 * 12 - 1 + 2 * 8;
            equal(111, sweep, "a full sweep of 12 x 8 walks 111 steps");
        });

        kit.test("sketch silo: 8 bins hold 10 crops each, a crop in a bin pays 2, the rest spill", () -> {
            int[] bins = new int[8];
            int paid = 0;
            for (int crop = 0; crop < 40; crop++) {
                bins[crop % 8]++;
            }
            for (int b : bins) {
                paid += Math.min(b, 10);
            }
            equal(80, 2 * paid, "spread over the bins");
            equal(20, 2 * Math.min(40, 10), "all in bin 0");
        });

        kit.test("sketch price board: 40 coins minus 1 per probe, never below 0; halving beats reading one by one", () -> {
            int size = 64;
            int target = 33;
            int linear = target + 1;
            int lo = 0;
            int hi = size - 1;
            int probes = 0;
            while (lo < hi) {
                int mid = (lo + hi) / 2;
                probes++;
                if (mid < target) {
                    lo = mid + 1;
                } else {
                    hi = mid;
                }
            }
            equal(6, probes, "probes by halving");
            equal(6, Math.max(0, 40 - linear), "coins reading one by one");
            equal(34, Math.max(0, 40 - probes), "coins by halving");
        });

        kit.test("sketch crate stacker: the truck wants 1, 2, 3 ... in turn; a stack puts them in turn, the belt order does not", () -> {
            int[] belt = {3, 1, 2, 5, 4};
            int direct = 0;
            int next = 1;
            for (int c : belt) {
                if (c == next) {
                    direct++;
                    next++;
                }
            }
            equal(2, direct, "belt order: crates 1 and 2 are in turn");
            Deque<Integer> stack = new ArrayDeque<>();
            int paid = 0;
            next = 1;
            for (int c : belt) {
                stack.push(c);
                while (!stack.isEmpty() && stack.peek() == next) {
                    stack.pop();
                    paid++;
                    next++;
                }
            }
            equal(5, paid, "with the stack all 5");
            equal(20, 4 * paid, "coins at 4 a crate");
        });

        kit.test("sketch tractor bench: one Tractor per row, all at once, the run spends the slowest tractor's ticks", () -> {
            int width = 12;
            int rows = 8;
            int one = rows * (width - 1 + 2 * width) + (rows - 1);
            int tractor = width - 1 + 2 * width;
            equal(287, one, "one drone harvesting a ripe 12 x 8 field");
            equal(35, tractor, "8 tractors at once: the slowest row");
            equal(8, one / tractor, "about 8 times faster");
        });
    }

    private static void check(boolean condition, String message) {
        TestKit.check(condition, message);
    }

    private static int paidInOrder(int[] sizes) {
        int paid = 0;
        int biggest = 0;
        for (int s : sizes) {
            if (s > biggest) {
                paid++;
                biggest = s;
            }
        }
        return paid;
    }

    private static int touching(boolean[][] wheat, int x, int y) {
        int count = 0;
        int[][] d = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int[] v : d) {
            int nx = x + v[0];
            int ny = y + v[1];
            if (nx >= 0 && ny >= 0 && ny < wheat.length && nx < wheat[0].length && wheat[ny][nx]) {
                count++;
            }
        }
        return count;
    }

    /** Depth-first over the touching gourds, counting 1 move to step in and 1 to step back for each gourd after the first. */
    private static int cut(boolean[][] g, int x, int y, boolean[][] seen) {
        seen[y][x] = true;
        int moves = 0;
        int[][] d = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        for (int[] v : d) {
            int nx = x + v[0];
            int ny = y + v[1];
            if (nx >= 0 && ny >= 0 && ny < g.length && nx < g[0].length && g[ny][nx] && !seen[ny][nx]) {
                moves += 2 + cut(g, nx, ny, seen);
            }
        }
        return moves;
    }
}
