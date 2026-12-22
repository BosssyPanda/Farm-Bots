public class Stall {
    private static int price = 2; // static: 1 copy for the whole class
    public static void setPrice(int newPrice) {
        price = newPrice;
    }
    public void sow(Drone drone, Crop crop) {
        drone.watch("price", price);
        for (int i = 0; i < price; i++) {
            drone.plant(crop);
            drone.moveEast();
        }
    }
}
