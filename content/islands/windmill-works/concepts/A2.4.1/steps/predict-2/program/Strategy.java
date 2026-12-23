public class Strategy {
    public int countThrough(int[] port, int[] dest) {
        int through = 0;
        for (int i = 0; i < port.length; i++) {
            if (port[i] == 443 && dest[i] == 1) {
                through++;
            }
        }
        return through;
    }
}
