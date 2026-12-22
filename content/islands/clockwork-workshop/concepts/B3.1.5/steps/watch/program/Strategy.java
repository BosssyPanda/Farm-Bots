public class Strategy {
    public void run(Drone drone, Farm farm) {
        Tank tank = new Tank();
        tank.fill(8);
        drone.watch("level", tank.getLevel());
        for (int i = 0; i < tank.getLevel(); i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }
}
