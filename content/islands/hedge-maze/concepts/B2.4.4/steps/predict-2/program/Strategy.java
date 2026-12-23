public class Strategy {
    public int nodes(int depth) {
        if (depth == 0) {
            return 1;
        }
        return 1 + nodes(depth - 1) + nodes(depth - 1);
    }
}
