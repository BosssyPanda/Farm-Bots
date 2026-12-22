public class Strategy {
    public void run(Drone drone, Farm farm) {
        Bag bag = new Bag();
        bag.add(5);
        bag.add(5);
        bag.add(5);
        int moves = bag.count(5);
        for (int i = 0; i < moves; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
