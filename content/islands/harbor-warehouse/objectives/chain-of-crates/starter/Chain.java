// Build the loading chain. A chain is known by its first node (head); an empty chain is null.
// Each method gets the head and returns a head. addFirst, addLast and indexOf are written for you. You write remove.
public class Chain {
    // Put a new node holding value in front of the chain and return the new head.
    // addFirst(null, 4) returns a node holding 4.
    public Node addFirst(Node head, int value) {
        Node node = new Node(value);
        node.next = head;
        return node;
    }

    // Put a new node holding value at the end and return the head (the new node itself when the chain is empty).
    // On the chain 3, 5, addLast(head, 9) makes 3, 5, 9.
    public Node addLast(Node head, int value) {
        Node node = new Node(value);
        if (head == null) {
            return node;
        }
        Node current = head;
        while (current.next != null) {
            current = current.next;
        }
        current.next = node;
        return head;
    }

    // Unlink the FIRST node that holds value and return the head; a chain without the value comes back unchanged.
    // On the chain 3, 5, 3, remove(head, 3) leaves 5, 3.
    public Node remove(Node head, int value) {
        Node previous = null;
        Node current = head;
        while (current != null) {
            // Write here, inside the loop, in this order:
            // 1. if current.value is value, then unlink current:
            //    - if previous is null, current is the head: return current.next
            //    - otherwise set previous.next = current.next, then return head
            // The 2 lines below walk on when current is not the one: previous stays 1 node behind current.
            
            previous = current;
            current = current.next;
        }
        return head;
    }

    // Return the position, from 0, of the first node that holds value, or -1 when none does.
    // On the chain 3, 5, 8, indexOf(head, 8) is 2.
    public int indexOf(Node head, int value) {
        int position = 0;
        Node current = head;
        while (current != null) {
            if (current.value == value) {
                return position;
            }
            position = position + 1;
            current = current.next;
        }
        return -1;
    }
}
