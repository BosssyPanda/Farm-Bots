// [7] <--> [3] <--> [5] <--> back to [7]. current starts at 7.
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
        current = current.prev;
        current = current./*<edit>*/value/*</edit>*/;
        for (int i = 0; i < current.value; i++) {
            drone.moveEast();
        }
        drone.plant(Crop.CORN);
    }
}
