public class CrateBag {
    private int[] counts = new int[100];
    private int total = 0;

    public void add(int label) {
        counts[label] = counts[label] + 1;
        total = total + 1;
    }

    public boolean remove(int label) {
        if (label < 0 || label >= counts.length) {
            return false;
        }
        if (counts[label] == 0) {
            return false;
        }
        counts[label] = counts[label] - 1;
        total = total - 1;
        return true;
    }

    public int count(int label) {
        if (label < 0 || label >= counts.length) {
            return 0;
        }
        return counts[label];
    }

    public int size() {
        return total;
    }
}
