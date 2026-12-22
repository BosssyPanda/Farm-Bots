public class Strategy {
    // Return the node that stores the key: the remainder of key divided by nodes.
    // With 3 nodes, key 7 lives on node 1.
    public int nodeFor(int key, int nodes) {
        return 0;
    }

    // Return the node that stores the backup copy: the node after nodeFor, and node 0 after the last node.
    // With 3 nodes, the copy of key 7 is on node 2 and the copy of key 5 is on node 0.
    public int copyNode(int key, int nodes) {
        return 0;
    }

    // Move amount from balance[from] to balance[to] and return true.
    // When balance[from] holds less than amount, change nothing and return false.
    // For {8, 3, 4}, from 0, to 1 and amount 5 the balances become {3, 8, 4} and the answer is true.
    public boolean transfer(int[] balance, int from, int to, int amount) {
        return false;
    }

    // node[n] holds the values stored on node n. Return the total of all values on all nodes.
    // For {{1, 2}, {}, {4}} the answer is 7.
    public int globalTotal(int[][] node) {
        return 0;
    }
}
