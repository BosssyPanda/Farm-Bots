public class Strategy {
    // countRequests returns how many requests village group sent. 0 is Hill, 1 is Dale.
    // Bias: a rule learns most from the village that sent the most requests.
    public int countRequests(int[] village, int group) {
        int total = /*<edit>*/0/*</edit>*/;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == group) {
                total++;
            }
        }
        return total;
    }
}
