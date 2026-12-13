// The crate carousel: a circular doubly linked list. An empty ring is null.
public class Ring {
    // Make a new node holding value. When current is null it is alone and both its links point to itself.
    // Otherwise it goes between current and current.next (four links change). Return the new node.
    public DNode insertAfter(DNode current, int value) {
        DNode node = new DNode(value);
        if (current == null) {
            node.prev = node;
            node.next = node;
            return node;
        }
        DNode after = current.next;
        node.prev = current;
        node.next = after;
        after.prev = node;
        current.next = node;
        return node;
    }

    // Unlink current and return the node that was after it; return null when current was the only node or is null.
    public DNode remove(DNode current) {
        if (current == null) {
            return null;
        }
        DNode before = current.prev;
        DNode after = current.next;
        if (after == current) {
            return null;
        }
        before.next = after;
        after.prev = before;
        return after;
    }

    // Move steps nodes forward along next when steps is positive, or backward along prev when it is negative.
    // A step of 0 or a null ring returns current. In a ring of 3, stepping 4 forward lands one node ahead.
    public DNode step(DNode current, int steps) {
        if (current == null) {
            return current;
        }
        int count = steps;
        if (count < 0) {
            count = -count;
        }
        DNode node = current;
        for (int i = 0; i < count; i++) {
            if (steps > 0) {
                node = node.next;
            } else {
                node = node.prev;
            }
        }
        return node;
    }
}
