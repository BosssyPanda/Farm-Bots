public class Strategy {
    // Deletion drops bad rows. It can drop a duplicate too: a row that appears twice.
    // dropMissing drops every -1. It counts the good readings first, then fills a new, shorter array.
    public int[] dropMissing(int[] readings) {
        int count = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] != -1) {
                count++;
            }
        }
        int[] kept = new int[________];
        int next = 0;
        for (int i = 0; i < readings.length; i++) {
            if (readings[i] != -1) {
                kept[________] = readings[i];
                next++;
            }
        }
        return ________;
    }
}
