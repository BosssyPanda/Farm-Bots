public class Strategy {
    // NAND: false only when both are true. nand(true, true) is false; nand(true, false) is true.
    public boolean nand(boolean a, boolean b) {
        if (a && b) {
            return false;
        }
        return true;
    }

    // NOR: true only when both are false. nor(false, false) is true; nor(true, false) is false.
    public boolean nor(boolean a, boolean b) {
        if (a || b) {
            return false;
        }
        return true;
    }

    // XOR: true when exactly one is true. xor(true, false) is true; xor(true, true) is false.
    public boolean xor(boolean a, boolean b) {
        return a != b;
    }

    // XNOR: true when both are the same. xnor(false, false) is true; xnor(true, false) is false.
    public boolean xnor(boolean a, boolean b) {
        return a == b;
    }

    // The lamp is on when it is dark AND a ship is near, OR when there is fog.
    // lampOn(true, false, true) is true, because of the fog.
    public boolean lampOn(boolean dark, boolean ship, boolean fog) {
        if (fog) {
            return true;
        }
        return dark && ship;
    }
}
