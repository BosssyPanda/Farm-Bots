import java.util.ArrayList;

// Build an observer subject: keep the listeners you are given (never more than 5).
// ring(rings) tells every listener kept so far, in the order they were added, by calling heard(rings) on it.
public class Bell {
    private ArrayList<Listener> listeners = new ArrayList<Listener>();

    public void addListener(Listener listener) {
        listeners.add(listener);
    }

    public void ring(int rings) {
        for (int i = 0; i < listeners.size(); i++) {
            listeners.get(i).heard(rings);
        }
    }
}
