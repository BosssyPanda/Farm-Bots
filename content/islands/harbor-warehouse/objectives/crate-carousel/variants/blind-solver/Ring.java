public class Ring {
    public DNode insertAfter(DNode current, int value) {
        DNode node = new DNode(value);
        if (current == null) {
            node.next = node;
            node.prev = node;
            return node;
        }
        node.prev = current;
        node.next = current.next;
        current.next.prev = node;
        current.next = node;
        return node;
    }

    public DNode remove(DNode current) {
        if (current == null) {
            return null;
        }
        if (current.next == current) {
            return null;
        }
        DNode after = current.next;
        DNode before = current.prev;
        before.next = after;
        after.prev = before;
        return after;
    }

    public DNode step(DNode current, int steps) {
        if (current == null) {
            return current;
        }
        DNode node = current;
        if (steps > 0) {
            for (int i = 0; i < steps; i++) {
                node = node.next;
            }
        } else if (steps < 0) {
            for (int i = 0; i < -steps; i++) {
                node = node.prev;
            }
        }
        return node;
    }
}
