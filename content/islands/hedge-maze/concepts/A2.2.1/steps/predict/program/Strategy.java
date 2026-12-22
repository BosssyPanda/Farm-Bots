public class Strategy {
    // topology 1 is a star, 2 is a mesh and 3 is a hybrid. nodes is the number of devices.
    public int links(int topology, int nodes) {
        if (topology == 1) {
            return nodes;
        }
        if (topology == 2) {
            return nodes * (nodes - 1) / 2;
        }
        return nodes + 1;
    }

    // How many more links a mesh needs than a star does.
    public int extraLinks(int nodes) {
        return links(2, nodes) - links(1, nodes);
    }
}
