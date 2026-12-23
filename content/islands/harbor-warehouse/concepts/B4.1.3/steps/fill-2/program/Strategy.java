public class Strategy {
    public int check() {
        DNode a = new DNode(5);
        DNode b = new DNode(8);
        DNode c = new DNode(2);
        a.next = b;
        b.next = c;
        c.next = ________;
        b.prev = a;
        c.prev = b;
        a.prev = ________;
        return a.next.next.next.________.prev.value;
    }
}
