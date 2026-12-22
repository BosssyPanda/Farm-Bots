public class Strategy {
    // headerBytes adds up the headers that the 4 layers add to a message.
    public int headerBytes(int[] headers) {
        int total = /*<edit>*/0/*</edit>*/;
        for (int layer = 0; layer < headers.length; layer++) {
            total = total + headers[layer];
        }
        return total;
    }
}
