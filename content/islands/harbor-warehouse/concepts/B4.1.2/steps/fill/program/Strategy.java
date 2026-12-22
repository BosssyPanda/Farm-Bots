public class Strategy {
    public int length(int[] values) {
        Node head = null;
        for (int i = 0; i < values.length; i++) {
            Node node = new Node(values[i]);
            node.next = head;
            head = node;
        }
        // A new node goes in front by changing links; an array would shift every item. head == null: empty list.
        int count = 0;
        Node current = head;
        while (current != ________) {
            count = ________;
            current = current.________;
        }
        return count;
    }
}
