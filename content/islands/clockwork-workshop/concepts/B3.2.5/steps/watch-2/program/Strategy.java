public class Strategy {
    public void run(Drone drone, Farm farm) {
        MarkerFactory factory = new MarkerFactory();
        for (int tile = 0; tile < 5; tile++) {
            drone.watch("tile", tile);
            factory.make(tile).mark(drone);
            drone.moveEast();
        }
    }
}
