public class Strategy {
    // 1 is a star, 2 is a mesh and 3 is a hybrid.
    public int links(int topology, int nodes) {
        if (topology == 1) {
            return nodes;
        }
        if (topology == 2) {
            return nodes * (nodes - 1) / 2;
        }
        return nodes + 1;
    }

    // bestFor returns the most reliable topology that fits the budget. A mesh is the most reliable, then a hybrid, then a star.
    public int bestFor(int nodes, int budget) {
        int pick = 0;
        //<edit>
        // If the star fits the budget, set pick to 1. Then do the same for the hybrid, then for the mesh.
        //</edit>
        return pick;
    }
}
