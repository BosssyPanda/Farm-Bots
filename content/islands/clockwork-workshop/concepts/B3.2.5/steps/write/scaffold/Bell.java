// Observer pattern: the subject (Bell) keeps its observers (listeners) and tells each one.
public class Bell {
    private Listener[] listeners = new Listener[5];
    private int count;
    public void addListener(Listener listener) {
        listeners[count] = listener;
        count = count + 1;
    }
    public void ring(Drone drone) {
        //<edit>
        // Write the loop here, 3 lines: call heard(drone) on each listener kept so far.
        //</edit>
    }
}
