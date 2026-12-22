public class Strategy {
    public int networkKind(int metres) {
        if (metres <= 10) {
            return 1;
        }
        if (metres <= 1000) {
            return 2;
        }
        return 3;
    }

    // countLans counts the links whose kind is a LAN, kind 2.
    public int countLans(int[] links) {
        int count = /*<edit>*/0/*</edit>*/;
        for (int i = 0; i < links.length; i++) {
            if (networkKind(links[i]) == 2) {
                count++;
            }
        }
        return count;
    }
}
