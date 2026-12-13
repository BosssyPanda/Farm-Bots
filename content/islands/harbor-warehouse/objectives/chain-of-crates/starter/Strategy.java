// The farm calls this file. You do not change it.
public class Strategy {
    // Build a chain from the operations (1 addFirst, 2 addLast, 3 remove, each with the value at the same
    // position), then return the chain's values from its first node to its last.
    // build({2, 2, 1}, {5, 6, 7}) is {7, 5, 6}.
    public int[] build(int[] ops, int[] values) {
        Chain chain = new Chain();
        Node head = null;
        for (int i = 0; i < ops.length; i++) {
            if (ops[i] == 1) {
                head = chain.addFirst(head, values[i]);
            } else if (ops[i] == 2) {
                head = chain.addLast(head, values[i]);
            } else {
                head = chain.remove(head, values[i]);
            }
        }
        int count = 0;
        Node current = head;
        while (current != null && count < ops.length) {
            count = count + 1;
            current = current.next;
        }
        int[] result = new int[count];
        current = head;
        for (int i = 0; i < count; i++) {
            result[i] = current.value;
            current = current.next;
        }
        return result;
    }

    // Build a chain with addLast for every value in order, then return the position of the target in it.
    // find({4, 8, 6}, 6) is 2. find({4, 8, 6}, 5) is -1.
    public int find(int[] values, int target) {
        Chain chain = new Chain();
        Node head = null;
        for (int i = 0; i < values.length; i++) {
            head = chain.addLast(head, values[i]);
        }
        return chain.indexOf(head, target);
    }
}
