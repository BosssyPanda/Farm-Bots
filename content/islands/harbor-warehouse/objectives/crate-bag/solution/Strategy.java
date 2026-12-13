// The farm calls this file. You do not change it.
public class Strategy {
    // Run the operations on a new bag and return one answer for each: add and size answer the size,
    // remove answers 1 or 0, count answers the count. useBag({1, 1, 3}, {7, 7, 7}) is {1, 2, 2}.
    public int[] useBag(int[] ops, int[] labels) {
        CrateBag bag = new CrateBag();
        int[] results = new int[ops.length];
        for (int i = 0; i < ops.length; i++) {
            if (ops[i] == 1) {
                bag.add(labels[i]);
                results[i] = bag.size();
            } else if (ops[i] == 2) {
                if (bag.remove(labels[i])) {
                    results[i] = 1;
                } else {
                    results[i] = 0;
                }
            } else if (ops[i] == 3) {
                results[i] = bag.count(labels[i]);
            } else {
                results[i] = bag.size();
            }
        }
        return results;
    }
}
