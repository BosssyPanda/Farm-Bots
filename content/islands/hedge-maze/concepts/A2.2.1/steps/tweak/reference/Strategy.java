public class Strategy {
    // starLinks counts the links of a star: 1 link from each node to the centre.
    public int starLinks(int nodes) {
        int total = /*<edit>*/0/*</edit>*/;
        for (int node = 0; node < nodes; node++) {
            total++;
        }
        return total;
    }
}
