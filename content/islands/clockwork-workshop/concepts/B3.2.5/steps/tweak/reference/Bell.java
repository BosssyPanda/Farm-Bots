// Observer pattern: the subject (Bell) keeps its observers (listeners) and tells each one.
public class Bell {
    private Listener[] listeners = new Listener[5];
    private int count;
    public void addListener(Listener listener) {
        listeners[count] = listener;
        count = count + 1;
    }
    public void ring(Drone drone) {
        for (int i = 0; i < /*<edit>*/count/*</edit>*/; i++) {
            listeners[i].heard(drone);
        }
    }
}
