// [7] <--> [3] <--> [5] <--> back to [7]. current starts at 7.
// next goes forward, prev goes back. No link is null. Not singly linked (1 link, next): doubly linked (2 links).
public class Strategy {
    public void run(Drone drone, Farm farm) {
        DNode current = new DNode(7);
        DNode b = new DNode(3);
        DNode c = new DNode(5);
        current.next = b;
        b.next = c;
        c.next = current;
        current.prev = c;
        b.prev = current;
        c.prev = b;
        for (int i = 0; i < 4; i++) {
            drone.watch("value", current.value);
            drone.moveEast();
            current = current.next;
        }
    }
}
