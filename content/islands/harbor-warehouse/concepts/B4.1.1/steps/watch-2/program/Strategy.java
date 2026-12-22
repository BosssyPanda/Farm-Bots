public class Strategy {
    public void run(Drone drone, Farm farm) {
        Bag bag = new Bag();
        bag.add(2);
        bag.add(9);
        bag.add(2);
        bag.add(5);
        for (int i = 0; i < bag.size(); i++) {
            drone.plant(Crop.CORN);
            drone.moveEast();
        }
        drone.watch("size", bag.size());
    }
}
