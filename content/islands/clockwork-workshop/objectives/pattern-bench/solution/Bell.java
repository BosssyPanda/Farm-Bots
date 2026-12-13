// Build an observer subject: keep the listeners you are given (never more than 5).
// ring(rings) tells every listener kept so far, in the order they were added, by calling heard(rings) on it.
public class Bell {
    private Listener[] listeners = new Listener[5];
    private int count;

    public void addListener(Listener listener) {
        listeners[count] = listener;
        count = count + 1;
    }

    public void ring(int rings) {
        for (int i = 0; i < count; i++) {
            listeners[i].heard(rings);
        }
    }
}
