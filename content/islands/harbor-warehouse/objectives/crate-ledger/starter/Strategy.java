// The farm calls this file. You do not change it.
public class Strategy {
    // Insert every value in inserts, then remove every value in removes, then return the tree in pre-order
    // (a node, then its left subtree, then its right subtree). shape({5, 2, 8}, {}) is {5, 2, 8}.
    public int[] shape(int[] inserts, int[] removes) {
        CrateTree tree = new CrateTree();
        TreeNode root = null;
        for (int i = 0; i < inserts.length; i++) {
            root = tree.insert(root, inserts[i]);
        }
        for (int i = 0; i < removes.length; i++) {
            root = tree.remove(root, removes[i]);
        }
        int[] result = new int[count(root)];
        fill(root, result, 0);
        return result;
    }

    // Insert every value in inserts, then return 1 for each query the tree contains and 0 for each it does not.
    // lookups({5, 2, 8}, {2, 7}) is {1, 0}.
    public int[] lookups(int[] inserts, int[] queries) {
        CrateTree tree = new CrateTree();
        TreeNode root = null;
        for (int i = 0; i < inserts.length; i++) {
            root = tree.insert(root, inserts[i]);
        }
        int[] answers = new int[queries.length];
        for (int i = 0; i < queries.length; i++) {
            if (tree.contains(root, queries[i])) {
                answers[i] = 1;
            }
        }
        return answers;
    }

    // Count the nodes of a tree.
    private int count(TreeNode node) {
        if (node == null) {
            return 0;
        }
        return 1 + count(node.left) + count(node.right);
    }

    // Write the values in pre-order from this position; return the next free position.
    private int fill(TreeNode node, int[] result, int position) {
        if (node == null) {
            return position;
        }
        result[position] = node.value;
        int next = fill(node.left, result, position + 1);
        return fill(node.right, result, next);
    }
}
