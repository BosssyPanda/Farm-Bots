// abstract class: it cannot be built with new. It exists to be extended.
public abstract class Panel {
    // abstract method: only its first line, with no body. Every subclass must write it.
    public abstract int area();
    // Shared code: written once here, used by every subclass.
    public void paint(Drone drone) {
        for (int i = 0; i < area(); i++) {
            drone.plant(Crop.WHEAT);
            drone.moveEast();
        }
    }
}
