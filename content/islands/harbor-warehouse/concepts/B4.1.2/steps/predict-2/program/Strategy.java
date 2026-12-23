public class Strategy {
    public int check() {
        Node a = new Node(2);
        Node b = new Node(6);
        Node c = new Node(9);
        a.next = b;
        b.next = c;
        Node x = new Node(4);
        x.next = a.next;
        a.next = x;
        return a.next.next.value;
    }
}
