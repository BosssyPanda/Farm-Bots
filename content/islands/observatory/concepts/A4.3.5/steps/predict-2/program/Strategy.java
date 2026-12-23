public class Strategy {
    public int confidence(int[] hasTea, int[] hasJam) {
        int teaBaskets = 0;
        int bothBaskets = 0;
        for (int i = 0; i < hasTea.length; i++) {
            if (hasTea[i] == 1) {
                teaBaskets++;
                bothBaskets = bothBaskets + hasJam[i];
            }
        }
        return bothBaskets * 100 / teaBaskets;
    }
}
