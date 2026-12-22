public class Strategy {
    // topology 1 is a star, 2 is a mesh and 3 is a hybrid of 2 stars whose centres are linked.
    // nodes is the number of devices. Return the links needed.
    // A star needs 1 for each node, a mesh 1 for each pair of nodes, a hybrid 1 more than a star.
    public int links(int topology, int nodes) {
        return 0;
    }

    // Return how many nodes can still talk after the busiest device fails.
    // For 8 nodes the answers are 0 for a star, 7 for a mesh and 4 for a hybrid.
    public int nodesLeft(int topology, int nodes) {
        return 0;
    }

    // Return the most reliable topology that needs at most budget links: a mesh, then a hybrid, then a star.
    // Return 0 when none fits. For 8 nodes and the budget 20 the answer is 3.
    public int bestFor(int nodes, int budget) {
        return 0;
    }
}
