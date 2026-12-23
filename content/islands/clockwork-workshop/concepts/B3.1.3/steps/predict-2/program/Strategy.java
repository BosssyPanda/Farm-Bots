public class Strategy {
    public int test() {
        Ticket a = new Ticket();
        Ticket b = new Ticket();
        Ticket c = new Ticket();
        return a.number() + Ticket.nextNumber();
    }
}
