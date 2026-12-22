public class Strategy {
    // A method that calls itself is recursive. insert runs again on node.left or node.right.
    // A run on null makes a new node and stops. The result is stored back. insert returns the top node.
    public int added() {
        TreeNode root = insert(null, 40);
        root = insert(root, 30);
        root = insert(root, 20);
        return root.left.value;
    }
    public TreeNode insert(TreeNode node, int value) {
        if (node == null) {
            return new TreeNode(value);
        }
        if (value < node.value) {
            node.left = insert(node.left, value);
        } else {
            node.right = insert(node.right, value);
        }
        return node;
    }
}
