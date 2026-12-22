// Bag is an abstract data type (ADT): it is known by its operations, add and size.
// A data structure is the way data is stored. An ADT names only the operations.
public class Strategy {
    public void run(Drone drone, Farm farm) {
        Bag bag = new Bag();
        bag.add(7);
        bag.add(3);
        bag.add(7);
        for (int i = 0; i < bag.size(); i++) {
            drone.moveEast();
        }
        drone.plant(Crop.WHEAT);
    }
}
