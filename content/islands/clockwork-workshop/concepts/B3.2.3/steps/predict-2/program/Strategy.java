public class Strategy {
    public int test() {
        Fence a = new SquareFence(3);
        Fence b = new LineFence(10);
        return a.posts() + b.posts();
    }
}
