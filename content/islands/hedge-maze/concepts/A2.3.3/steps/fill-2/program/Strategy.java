public class Strategy {
    public int bytesSent(int items, int packetSize, int header) {
        int packets = items / ________;
        if (items ________ packetSize > 0) {
            packets++;
        }
        return items + packets * ________;
    }
}
