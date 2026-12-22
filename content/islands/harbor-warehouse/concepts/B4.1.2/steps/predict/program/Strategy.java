// head --> [3] --> [5] --> [8] --> null, before the change
// Each node also stores a reference, so a linked list uses more memory than an array.
// To evaluate means to weigh strengths and limits. Linked list: fast insert at the front, extra memory, no jump to an index.
public class Strategy {
    public int check() {
        Node head = new Node(3);
        Node second = new Node(5);
        Node third = new Node(8);
        head.next = second;
        second.next = third;
        Node previous = head;
        Node current = second;
        previous.next = current.next;
        return head.next.value;
    }
}
