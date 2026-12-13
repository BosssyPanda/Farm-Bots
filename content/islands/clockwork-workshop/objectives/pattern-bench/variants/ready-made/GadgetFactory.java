// Build a factory: make(kind) gives a new Whistle for kind 1, a new Lamp for kind 2 and a plain Gadget for any other kind.
public class GadgetFactory {
    public Gadget make(int kind) {
        if (kind == 1) {
            return new Whistle();
        } else if (kind == 2) {
            return new Lamp();
        } else {
            return new Gadget();
        }
    }
}
