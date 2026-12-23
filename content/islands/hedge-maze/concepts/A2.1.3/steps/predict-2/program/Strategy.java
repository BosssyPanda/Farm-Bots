public class Strategy {
    public int known(int[] table, int[] asked) {
        int count = 0;
        for (int i = 0; i < asked.length; i++) {
            for (int p = 0; p < table.length; p++) {
                if (table[p] == asked[i]) { count++; }
            }
        }
        return count;
    }
}
