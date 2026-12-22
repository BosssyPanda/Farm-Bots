public class Strategy {
    public int headerBytes(int[] headers) {
        int total = 0;
        for (int layer = 0; layer < headers.length; layer++) {
            total = total + headers[layer];
        }
        return total;
    }

    // wireBytes returns the size of a message on the wire: the payload and every header.
    public int wireBytes(int payload, int[] headers) {
        int total = 0;
        //<edit>
        // Set total to the payload plus all the headers.
        //</edit>
        return total;
    }
}
