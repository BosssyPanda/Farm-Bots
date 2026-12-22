public class Strategy {
    // A subtree is a node with everything below it. A traversal visits every node in 1 of 3 orders:
    // in-order (left subtree, node, right subtree), pre-order (node, left subtree, right subtree)
    // and post-order (left subtree, right subtree, node). In-order visits the smallest value first.
    // To remove a node with 2 children, copy in the smallest value of its right subtree, then remove that value.
    public int smallest(int middle, int low, int high) {
        TreeNode node = new TreeNode(50);
        node.left = new TreeNode(middle);
        node.left.left = new TreeNode(low);
        node.right = new TreeNode(high);
        while (node.left != null) {
            node = node./*<edit>*/right/*</edit>*/;
        }
        return node.value;
    }
}
