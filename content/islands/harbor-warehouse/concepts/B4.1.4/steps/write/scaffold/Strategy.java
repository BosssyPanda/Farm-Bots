public class Strategy {
    public int removeOne(int middle, int low) {
        TreeNode root = new TreeNode(50);
        root.left = new TreeNode(middle);
        root.left.left = new TreeNode(low);
        // Delete (remove) the node middle. A leaf has no child: parent.left = null would remove a leaf.
        // This node has 1 child, low. Link its parent to that child instead.
        TreeNode parent = root;
        TreeNode node = parent.left;
        //<edit>
        // Write 1 line: link parent.left to the child of node.
        //</edit>
        // If root.left still has a child, the node was not deleted: return -1.
        if (root.left.left != null) {
            return -1;
        }
        return root.left.value;
    }
}
