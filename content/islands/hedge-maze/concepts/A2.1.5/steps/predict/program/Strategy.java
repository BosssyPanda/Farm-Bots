public class Strategy {
    // arrived lists the segment numbers that have arrived. Numbers start at 0.
    public boolean has(int[] arrived, int number) {
        for (int i = 0; i < arrived.length; i++) {
            if (arrived[i] == number) {
                return true;
            }
        }
        return false;
    }

    // The receiver asks for the lowest number that has not arrived.
    public int nextExpected(int[] arrived) {
        int next = 0;
        while (has(arrived, next)) {
            next++;
        }
        return next;
    }
}
