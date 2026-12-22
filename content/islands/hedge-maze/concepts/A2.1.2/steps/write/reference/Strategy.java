public class Strategy {
    // A distributed system keeps going when nodes fail. down nodes of the nodes have failed.
    // requestsLeft returns the requests it can still handle. Each working node takes perNode.
    public int requestsLeft(int nodes, int down, int perNode) {
        int left = 0;
        //<edit>
        left = (nodes - down) * perNode;
        //</edit>
        return left;
    }
}
