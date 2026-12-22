public class Strategy {
    // up[i] is 1 when node i works and 0 when it is down.
    // A central system needs node 0. Return true when it works. For {1, 0, 1} the answer is true.
    public boolean centralWorks(int[] up) {
        return false;
    }

    // A distributed system works while at least 1 node is up. For {0, 0, 1} the answer is true.
    public boolean distributedWorks(int[] up) {
        return false;
    }

    // Each working node handles perNode requests. For {1, 0, 1, 1} and 25 the answer is 75.
    public int requestsHandled(int[] up, int perNode) {
        return 0;
    }
}
