public class Strategy {
    // A decision tree asks 1 question at a time. Each answer leads to the next question
    // or to a leaf. A leaf holds the label: 1 is a crop and 0 is a weed.
    public int classify(int size, int weight) {
        if (size > 6) {
            return 1;
        }
        if (weight > /*<edit>*/4/*</edit>*/) {
            return 1;
        }
        return 0;
    }
}
