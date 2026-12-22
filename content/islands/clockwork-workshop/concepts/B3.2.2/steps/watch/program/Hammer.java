// Hammer is a subclass of Tool. It overrides work(): it plants corn instead.
public class Hammer extends Tool {
    @Override
    public void work(Drone drone) {
        drone.plant(Crop.CORN);
    }
}
