public class Strategy {
    public int test() {
        Barrel barrel = new Barrel(20);
        barrel.pour(5);
        barrel.pour(8);
        return barrel.getLitres();
    }
}
