// The crate ledger: a binary search tree. An empty tree is null.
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
    public boolean contains(TreeNode root, int value) {
        if (root == null) {
            return false;
        }
        if (value == root.value) {
            return true;
        }
        if (value < root.value) {
            return contains(root.left, value);
        }
        return contains(root.right, value);
    }

    // Remove the value and return the root. A leaf is unlinked; a node with one child is replaced by that child;
    // a node with two children takes the SMALLEST value of its right subtree, and that value is then removed from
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
        TreeNode smallest = root.right;
        while (smallest.left != null) {
            smallest = smallest.left;
        }
        root.value = smallest.value;
        root.right = remove(root.right, smallest.value);
        return root;
    }
}
