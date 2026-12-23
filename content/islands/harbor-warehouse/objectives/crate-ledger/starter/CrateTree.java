// Build the crate ledger: a binary search tree. An empty tree is null.
// insert is written for you, and so is most of remove. You write 2 missing parts: the end of contains, and the 2-children case of remove.
public class CrateTree {
    // Smaller values go left, larger go right; a value already in the tree changes nothing. Return the root.
    // Inserting 5, then 2, then 8 makes 5 the root with 2 on its left and 8 on its right.
    public TreeNode insert(TreeNode root, int value) {
        if (root == null) {
            return new TreeNode(value);
        }
        if (value < root.value) {
            root.left = insert(root.left, value);
        } else if (value > root.value) {
            root.right = insert(root.right, value);
        }
        return root;
    }

    // Return true when some node holds the value. contains(null, 5) is false.
    // contains calls itself on root.left or root.right, the way insert does above.
    public boolean contains(TreeNode root, int value) {
        if (root == null) {
            return false;
        }
        // Write here, replacing the line below, in this order:
        // 1. if value equals root.value, return true
        // 2. if value is smaller than root.value, return contains of root.left
        // 3. otherwise return contains of root.right
        return false;
    }

    // Remove the value and return the root. A leaf is unlinked; a node with one child is replaced by that child;
    // a node with 2 children takes the SMALLEST value of its right subtree, and that value is then removed from
    // the right subtree. A value not in the tree changes nothing.
    public TreeNode remove(TreeNode root, int value) {
        if (root == null) {
            return null;
        }
        if (value < root.value) {
            root.left = remove(root.left, value);
            return root;
        }
        if (value > root.value) {
            root.right = remove(root.right, value);
            return root;
        }
        if (root.left == null) {
            return root.right;
        }
        if (root.right == null) {
            return root.left;
        }
        // 2 children: smallest is now the smallest node of root.right.
        TreeNode smallest = root.right;
        while (smallest.left != null) {
            smallest = smallest.left;
        }
        // Write here: 1. copy smallest.value into root.value. 2. set root.right to remove(root.right, smallest.value).
        
        return root;
    }
}
