// head --> [7|next] --> [3|next] --> [5|next] --> null  (a singly linked list: 1 link per node)
// A node holds a value and a reference, next, to the node after it. head is the first node.
// null means no node follows. Following the links is traversing.
public class Strategy {
    public void run(Drone drone, Farm farm) {
        Node head = new Node(7);
        Node second = new Node(3);
        Node third = new Node(5);
        head.next = second;
        second.next = third;
        Node current = head;
        while (current.next != null) {
            drone.moveEast();
            current = current.next;
        }
        drone.plant(Crop.WHEAT);
    }
}
