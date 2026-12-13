public class CrateTree {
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
