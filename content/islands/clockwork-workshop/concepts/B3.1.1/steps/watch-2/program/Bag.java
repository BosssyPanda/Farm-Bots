public class Bag {
    private int seeds;
    public void load(int count) {
        seeds = seeds + count;
    }
    public int seeds() {
        return seeds;
    }
    // A method may take a Crop as a parameter, like any other value.
    public void sow(Drone drone, Crop crop) {
        for (int i = 0; i < seeds; i++) {
            drone.plant(crop);
            drone.moveEast();
        }
    }
}
