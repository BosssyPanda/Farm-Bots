public class Strategy {
    // A method that calls itself is recursive. insert calls itself on a smaller part of the tree.
    // null is an empty tree: it gets a new node. insert returns the top node, so root keeps the root.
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
