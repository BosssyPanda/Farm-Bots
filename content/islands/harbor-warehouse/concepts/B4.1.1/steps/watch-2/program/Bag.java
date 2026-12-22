public class Bag {
    // The data structure inside is 1 number. It forgets the labels.
    private int total = 0;
    public void add(int label) {
        total = total + 1;
    }
    public int size() {
        return total;
    }
}
