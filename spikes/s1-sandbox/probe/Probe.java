// S1 workload proxy: `java Probe.java` compiles this file in memory with jdk.compiler and runs it in
// the same JVM, the same shape as the planned in-process compile. Beginner Java only, like a player's code.
public class Probe {
    static int[][] grid = new int[8][8];

    static void plant(int x, int y) {
        grid[y][x] = 1;
    }

    static int harvestRow(int y) {
        int total = 0;
        for (int x = 0; x < 8; x++) {
            if (grid[y][x] > 0) {
                total += grid[y][x];
                grid[y][x] = 0;
            }
        }
        return total;
    }

    static void bubbleSort(int[] values) {
        for (int i = 0; i < values.length - 1; i++) {
            for (int j = 0; j < values.length - 1 - i; j++) {
                if (values[j] > values[j + 1]) {
                    int temp = values[j];
                    values[j] = values[j + 1];
                    values[j + 1] = temp;
                }
            }
        }
    }

    static int indexOf(int[] values, int target) {
        for (int i = 0; i < values.length; i++) {
            if (values[i] == target) {
                return i;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        long started = System.nanoTime();
        int harvested = 0;
        int[] yields = new int[200];
        for (int tick = 0; tick < 5000; tick++) {
            int x = tick % 8;
            int y = (tick / 8) % 8;
            plant(x, y);
            grid[y][x] += tick % 3;
            if (x == 7) {
                harvested += harvestRow(y);
            }
            yields[tick % yields.length] = (tick * 31) % 97;
        }
        bubbleSort(yields);
        int found = indexOf(yields, 42);
        System.out.println("harvested=" + harvested + " found=" + found + " runMs=" + (System.nanoTime() - started) / 1_000_000);
    }
}
