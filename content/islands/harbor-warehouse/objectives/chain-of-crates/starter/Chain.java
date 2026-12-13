// Build the loading chain. A chain is known by its first node (head); an empty chain is null.
// Each method gets the head and returns a head. Write the four methods so they link and unlink nodes.
public class Chain {
    // Put a new node holding value in front of the chain and return the new head.
    // addFirst(null, 4) returns a node holding 4.
    public Node addFirst(Node head, int value) {
        return head;
    }

    // Put a new node holding value at the end and return the head (the new node itself when the chain is empty).
    // On the chain 3, 5, addLast(head, 9) makes 3, 5, 9.
    public Node addLast(Node head, int value) {
        return head;
    }

    // Unlink the FIRST node that holds value and return the head; a chain without the value comes back unchanged.
    // On the chain 3, 5, 3, remove(head, 3) leaves 5, 3.
    public Node remove(Node head, int value) {
        return head;
    }

    // Return the position, from 0, of the first node that holds value, or -1 when none does.
    // On the chain 3, 5, 8, indexOf(head, 8) is 2.
    public int indexOf(Node head, int value) {
        return -1;
    }
}
