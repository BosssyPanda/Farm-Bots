public class Strategy {
    // Shop B counts in cents, but the warehouse stores 1 unit: dollars.
    // toDollars drops the leftover cents. It divides by the wrong number.
    public int toDollars(int cents) {
        return cents / /*<edit>*/100/*</edit>*/;
    }
}
