public class Strategy {
    public boolean test() {
        TreeNode root = new TreeNode(40);
        root.left = new TreeNode(20);
        root.right = new TreeNode(60);
        root.left.right = new TreeNode(30);
        return has(root, 30);
    }
    public boolean has(TreeNode node, int value) {
        if (node == ________) { return false; }
        if (value == node.value) { return true; }
        if (value < node.value) { return has(node.________, value); }
        return has(node.right, value);
    }
}
