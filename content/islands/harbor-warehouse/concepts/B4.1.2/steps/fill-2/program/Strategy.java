public class Strategy {
    public int check() {
        Node head = null;
        for (int i = 1; i <= 3; i++) {
            Node node = new Node(i * 5);
            node.next = ________;
            head = ________;
        }
        return head.next.value;
    }
}
