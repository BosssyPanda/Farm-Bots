// Factory: 1 class decides which class to build. Callers ask make() for a Gadget.
public class GadgetFactory {
    public Gadget make(int kind) {
        if (kind == 1) {
            return new Whistle();
        }
        return new Gadget();
    }
}
