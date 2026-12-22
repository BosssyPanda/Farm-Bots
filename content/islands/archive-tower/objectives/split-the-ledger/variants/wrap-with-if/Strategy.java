public class Strategy {
    public int nodeFor(int key, int nodes) {
        int node = key;
        while (node >= nodes) {
            node = node - nodes;
        }
        return node;
    }

    // The copy goes to the next node, or back to node 0 after the last one.
    public int copyNode(int key, int nodes) {
        int next = nodeFor(key, nodes) + 1;
        if (next == nodes) {
            next = 0;
        }
        return next;
    }

    public boolean transfer(int[] balance, int from, int to, int amount) {
        boolean enough = balance[from] >= amount;
        if (enough) {
            balance[from] -= amount;
            balance[to] += amount;
        }
        return enough;
    }

    public int globalTotal(int[][] node) {
        int total = 0;
        for (int[] part : node) {
            for (int value : part) {
                total += value;
            }
        }
        return total;
    }
}
