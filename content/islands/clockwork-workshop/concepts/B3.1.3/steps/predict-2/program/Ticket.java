public class Ticket {
    private static int next = 10;
    private int number;
    public Ticket() {
        number = next;
        next = next + 2;
    }
    public int number() {
        return number;
    }
    public static int nextNumber() {
        return next;
    }
}
