public class Strategy {
    public int last(int[] values) {
        Node head = null;
        for (int i = 0; i < values.length; i++) {
            Node node = new Node(values[i]);
            node.next = head;
            head = node;
        }
        Node current = head;
        //<edit>
        while (current.next != null) {
            current = current.next;
        }
        //</edit>
        return current.value;
    }
}
