public class Tally {
    private int[] counts = new int[20];
    public void add(int label) {
        counts[label] = counts[label] + 1;
    }
    public void remove(int label) {
        if (counts[label] > 0) {
            counts[label] = counts[label] - 1;
        }
    }
    public int count(int label) {
        return counts[label];
    }
}
