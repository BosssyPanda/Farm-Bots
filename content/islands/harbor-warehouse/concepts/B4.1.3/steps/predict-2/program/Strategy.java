public class Strategy {
    public int check() {
        DNode a = new DNode(2);
        DNode b = new DNode(4);
        DNode c = new DNode(6);
        DNode d = new DNode(8);
        a.next = b;
        b.next = c;
        c.next = d;
        d.next = a;
        a.prev = d;
        b.prev = a;
        c.prev = b;
        d.prev = c;
        return a.prev.prev.prev.next.next.value;
    }
}
