// The crate ledger: a binary search tree. An empty tree is null. insert and contains use loops.
public class CrateTree {
    // Smaller values go left, larger go right; a value already in the tree changes nothing. Return the root.
    // Inserting 5, then 2, then 8 makes 5 the root with 2 on its left and 8 on its right.
    public TreeNode insert(TreeNode root, int value) {
        TreeNode node = new TreeNode(value);
        if (root == null) {
            return node;
        }
        TreeNode current = root;
        while (current.value != value) {
            if (value < current.value) {
                if (current.left == null) {
                    current.left = node;
                }
                current = current.left;
            } else {
                if (current.right == null) {
                    current.right = node;
                }
                current = current.right;
            }
        }
        return root;
    }

    // Return true when some node holds the value. contains(null, 5) is false.
    public boolean contains(TreeNode root, int value) {
        TreeNode current = root;
        while (current != null) {
            if (value == current.value) {
                return true;
            }
            if (value < current.value) {
                current = current.left;
            } else {
                current = current.right;
            }
        }
        return false;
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
