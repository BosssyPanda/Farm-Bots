public class Strategy {
    public int test(int v) {
        Gate gate = new Gate();
        gate.setOpening(v);
        return gate.getOpening();
    }
}
