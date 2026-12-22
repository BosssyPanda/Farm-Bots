// Machine is the superclass: the class whose code its subclasses reuse.
public class Machine {
    public void work(Drone drone) {
        drone.moveEast();
    }
}
