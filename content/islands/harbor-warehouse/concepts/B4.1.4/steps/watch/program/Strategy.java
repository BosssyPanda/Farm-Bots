public class Strategy {
    public void run(Drone drone, Farm farm) {
        // A binary search tree: each node holds a value and has at most 2 children, left and right.
        // Smaller values go left, larger go right. 40 is the root, 20 and 60 are its children, 30 is the right child of 20.
        TreeNode node = new TreeNode(40);
        node.left = new TreeNode(20);
        node.right = new TreeNode(60);
        node.left.right = new TreeNode(30);
        while (node.value != 30) {
            drone.moveEast();
            if (30 < node.value) {
                node = node.left;
            } else {
                node = node.right;
            }
        }
        drone.plant(Crop.WHEAT);
    }
}
