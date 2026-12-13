public class Chain {
    public Node addFirst(Node head, int value) {
        Node node = new Node(value);
        node.next = head;
        return node;
    }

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

    public Node remove(Node head, int value) {
        Node previous = null;
        Node current = head;
        while (current != null) {
            if (current.value == value) {
                if (previous == null) {
                    return current.next;
                }
                previous.next = current.next;
                return head;
            }
            previous = current;
            current = current.next;
        }
        return head;
    }

    public int indexOf(Node head, int value) {
        Node current = head;
        int position = 0;
        while (current != null) {
            if (current.value == value) {
                return position;
            }
            current = current.next;
            position = position + 1;
        }
        return -1;
    }
}
