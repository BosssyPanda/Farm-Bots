public class Strategy {
    public int added() {
        TreeNode root = insert(null, 50);
        root = insert(root, 30);
        root = insert(root, 70);
        root = insert(root, 60);
        return root.right.left.value;
    }
    public TreeNode insert(TreeNode node, int value) {
        if (node == null) { return new TreeNode(value); }
        if (value < node.value) {
            node.left = insert(node.left, value);
        } else {
            node.right = insert(node.right, value);
        }
        return node;
    }
}
