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
        if (links(2, nodes) <= budget) { pick = 2; }
        else if (links(3, nodes) <= budget) { pick = 3; }
        else if (links(1, nodes) <= budget) { pick = 1; }
        //</edit>
        return pick;
    }
}
