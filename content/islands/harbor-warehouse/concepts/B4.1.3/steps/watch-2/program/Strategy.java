public class Strategy {
    public void run(Drone drone, Farm farm) {
        // [8] <--> [2] <--> back to [8]. current starts at 8.
        DNode current = new DNode(8);
        DNode other = new DNode(2);
        current.next = other;
        other.next = current;
        current.prev = other;
        other.prev = current;
        for (int i = 0; i < 3; i++) {
            drone.moveEast();
            current = current.next;
        }
        drone.watch("after 3 next", current.value);
        drone.moveWest();
        current = current.prev;
        drone.watch("after prev", current.value);
    }
}
