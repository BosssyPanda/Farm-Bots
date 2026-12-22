public class Strategy {
    public void run(Drone drone, Farm farm) {
        // 50 is the root, 30 and 70 are its children, 60 is the left child of 70.
        TreeNode node = new TreeNode(50);
        node.left = new TreeNode(30);
        node.right = new TreeNode(70);
        node.right.left = new TreeNode(60);
        int target = 65;
        while (node != null && node.value != target) {
            drone.moveEast();
            if (target < node.value) {
                node = node.left;
            } else {
                node = node.right;
            }
        }
        drone.watch("found", node != null);
    }
}
