public class Strategy {
    public int test() {
        return new AnimalFactory().make(3).eggs();
    }
}
