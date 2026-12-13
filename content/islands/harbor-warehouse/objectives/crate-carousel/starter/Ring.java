// Build the crate carousel: a circular doubly linked list. An empty ring is null.
// The driver holds the current node and passes it in; each method returns the new current node.
public class Ring {
    // Make a new node holding value. When current is null it is alone and both its links point to itself.
    // Otherwise it goes between current and current.next (four links change). Return the new node.
    public DNode insertAfter(DNode current, int value) {
        return new DNode(value);
    }

    // Unlink current and return the node that was after it; return null when current was the only node or is null.
    public DNode remove(DNode current) {
        return null;
    }

    // Move steps nodes forward along next when steps is positive, or backward along prev when it is negative.
    // A step of 0 or a null ring returns current. In a ring of 3, stepping 4 forward lands one node ahead.
    public DNode step(DNode current, int steps) {
        return current;
    }
}
