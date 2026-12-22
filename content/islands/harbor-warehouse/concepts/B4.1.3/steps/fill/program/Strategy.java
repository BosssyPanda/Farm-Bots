public class Strategy {
    public int check() {
        DNode ring = insertAfter(null, 4);
        ring = insertAfter(ring, 9);
        return ring.next.value * 100 + ring.next.prev.value * 10 + ring.next.next.value;
    }
    public DNode insertAfter(DNode current, int value) {
        DNode node = new DNode(value);
        if (current == null) {
            node.next = node;
            node.prev = node;
            return node;
        }
        node.prev = current;
        node.next = ________;
        current.next.prev = ________;
        current.next = ________;
        return node;
    }
}
