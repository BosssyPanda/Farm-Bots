public class Strategy {
    // The links come from one formula for each topology. bestFor tries the most reliable topology first.
    public int links(int topology, int nodes) {
        int[] byKind = {0, nodes, nodes * (nodes - 1) / 2, nodes + 1};
        return byKind[topology];
    }

    public int nodesLeft(int topology, int nodes) {
        int[] byKind = {0, 0, nodes - 1, nodes / 2};
        return byKind[topology];
    }

    public int bestFor(int nodes, int budget) {
        if (links(2, nodes) <= budget) {
            return 2;
        }
        if (links(3, nodes) <= budget) {
            return 3;
        }
        if (links(1, nodes) <= budget) {
            return 1;
        }
        return 0;
    }
}
