public class Counter {
    static int created = 0;
    String label;
    int count;

    Counter(String label) {
        this.label = label;
        created = created + 1;
    }

    void add(int amount) {
        count = count + amount;
    }
}
