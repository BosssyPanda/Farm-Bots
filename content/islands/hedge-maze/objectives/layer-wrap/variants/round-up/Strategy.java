public class Strategy {
    // Segments by rounding up with one sum, and the gap found by trying each number in turn.
    public int segments(int bytes, int size) {
        return (bytes + size - 1) / size;
    }

    public int wireBytes(int payload, int[] headers) {
        int total = payload;
        for (int header : headers) {
            total = total + header;
        }
        return total;
    }

    public int nextExpected(int[] arrived) {
        for (int number = 0; number <= arrived.length; number++) {
            boolean found = false;
            for (int i = 0; i < arrived.length; i++) {
                if (arrived[i] == number) {
                    found = true;
                }
            }
            if (!found) {
                return number;
            }
        }
        return arrived.length;
    }
}
