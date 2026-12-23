public class Strategy {
    public int growMesh(int from, int to) {
        int added = 0;
        for (int nodes = from; nodes < to; nodes++) {
            added = added + nodes;
        }
        return added;
    }
}
