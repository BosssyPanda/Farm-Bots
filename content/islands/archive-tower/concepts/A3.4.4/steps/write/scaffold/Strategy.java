public class Strategy {
    // nodeFor returns the node that stores a key: the remainder of key divided by nodes.
    public int nodeFor(int key, int nodes) {
        return key % nodes;
    }

    // copyNode returns the node that stores the backup copy of a key.
    // It is the node after the key's first node, and node 0 after the last node.
    public int copyNode(int key, int nodes) {
        int first = nodeFor(key, nodes);
        int copyAt = -1;
        //<edit>
        // Set copyAt to the node after first. After the last node it goes back to node 0.
        //</edit>
        return copyAt;
    }
}
