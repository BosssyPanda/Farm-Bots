// [first] <--> [middle] <--> [last] <--> back to [first]. current is the middle node.
// In a circular list of 1 node, current.next == current: removing it leaves an empty list (null).
public class Strategy {
    public int unlink(int first, int middle, int last) {
        DNode a = new DNode(first);
        DNode current = new DNode(middle);
        DNode c = new DNode(last);
        a.next = current;
        current.next = c;
        c.next = a;
        a.prev = c;
        current.prev = a;
        c.prev = current;
        //<edit>
        current.prev.next = current.prev;
        current.next.prev = current.next;
        //</edit>
        return a.next.value - c.prev.value;
    }
}
