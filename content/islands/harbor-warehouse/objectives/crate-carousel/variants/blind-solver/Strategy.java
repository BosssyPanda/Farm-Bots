// The farm calls this file. You do not change it.
public class Strategy {
    // Run the operations on a ring (1 insert the arg after current, 2 remove current, 3 step current by the arg),
    // then return the values going forward from current, then the values going backward from current.
    // After inserting 4, 6 and 9, current is 9: turnRing({1, 1, 1}, {4, 6, 9}) is {9, 4, 6, 9, 6, 4}.
    public int[] turnRing(int[] ops, int[] args) {
        Ring ring = new Ring();
        DNode current = null;
        int size = 0;
        for (int i = 0; i < ops.length; i++) {
            if (ops[i] == 1) {
                current = ring.insertAfter(current, args[i]);
                size = size + 1;
            } else if (ops[i] == 2) {
                if (current != null) {
                    size = size - 1;
                }
                current = ring.remove(current);
            } else {
                current = ring.step(current, args[i]);
            }
        }
        int[] result = new int[2 * size];
        DNode walker = current;
        for (int i = 0; i < size && walker != null; i++) {
            result[i] = walker.value;
            walker = walker.next;
        }
        walker = current;
        for (int i = 0; i < size && walker != null; i++) {
            result[size + i] = walker.value;
            walker = walker.prev;
        }
        return result;
    }
}
