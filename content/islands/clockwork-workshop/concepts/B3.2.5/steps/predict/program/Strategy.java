public class Strategy {
    public int price(int kind) {
        return new GadgetFactory().make(kind).price();
    }
}
