// head --> [4] --> [7] --> [9] --> null
// A linked list is a dynamic data structure: it grows or shrinks 1 node at a time.
// To reach a node, follow the links one by one. An array jumps straight to a slot.
public class Strategy {
    public void run(Drone drone, Farm farm) {
        Node head = new Node(4);
        Node second = new Node(7);
        Node third = new Node(9);
        head.next = second;
        second.next = third;
        Node current = head;
        while (current.value != /*<edit>*/9/*</edit>*/) {
            current = current.next;
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
