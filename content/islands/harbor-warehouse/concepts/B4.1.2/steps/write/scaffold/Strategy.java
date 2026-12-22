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
        // Write the loop here: move current to the last node.
        //</edit>
        return current.value;
    }
}
