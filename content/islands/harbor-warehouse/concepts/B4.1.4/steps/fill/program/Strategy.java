public class Strategy {
    public int added(int value) {
        TreeNode root = insert(null, 40);
        root = insert(root, 20);
        root = insert(root, value);
        return root.left.left.value;
    }
    public TreeNode insert(TreeNode node, int value) {
        if (node == null) {
            return new TreeNode(________);
        }
        if (value < node.value) {
            node.________ = insert(node.left, value);
        } else {
            node.right = insert(node.right, value);
        }
        return ________;
    }
}
