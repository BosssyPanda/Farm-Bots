// [7] <--> [3] <--> [5] <--> back to [7]. current starts at 7.
// In a circular list of 1 node, next and prev both refer to the node itself.
public class Strategy {
    public int check() {
        DNode current = new DNode(7);
        DNode b = new DNode(3);
        DNode c = new DNode(5);
        current.next = b;
        b.next = c;
        c.next = current;
        current.prev = c;
        b.prev = current;
        c.prev = b;
        for (int i = 0; i > -4; i--) {
            current = current.prev;
        }
        return current.value;
    }
}
