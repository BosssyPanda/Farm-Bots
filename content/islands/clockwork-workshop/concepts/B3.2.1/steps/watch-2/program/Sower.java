// No work() here: Sower inherits it unchanged.
public class Sower extends Machine {
    private int planted;
    public void sow(Drone drone) {
        planted = planted + 1;
        drone.watch("planted", planted);
        drone.plant(Crop.CARROT);
    }
}
