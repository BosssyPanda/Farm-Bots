public class Strategy {
    public void run(Drone drone, Farm farm) {
        Node head = new Node(6);
        head.next = new Node(1);
        head.next.next = new Node(9);
        Node current = head;
        while (current.next != null) {
            drone.watch("value", current.value);
            drone.plant(Crop.CARROT);
            drone.moveEast();
            current = current.next;
        }
    }
}
