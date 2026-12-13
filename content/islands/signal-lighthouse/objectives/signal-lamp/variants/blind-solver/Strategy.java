public class Strategy {
    public boolean nand(boolean a, boolean b) {
        return !(a && b);
    }

    public boolean nor(boolean a, boolean b) {
        return !(a || b);
    }

    public boolean xor(boolean a, boolean b) {
        return (a || b) && !(a && b);
    }

    public boolean xnor(boolean a, boolean b) {
        return (a && b) || (!a && !b);
    }

    public boolean lampOn(boolean dark, boolean ship, boolean fog) {
        return (dark && ship) || fog;
    }
}
