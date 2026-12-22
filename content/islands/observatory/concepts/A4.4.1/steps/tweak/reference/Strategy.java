public class Strategy {
    // asked returns how many requests came from village group. Village 0 is Hill and village 1 is Dale.
    // Bias starts with unbalanced data: the rule learns most from the village that sent the most requests.
    public int asked(int[] village, int group) {
        int total = /*<edit>*/0/*</edit>*/;
        for (int i = 0; i < village.length; i++) {
            if (village[i] == group) {
                total++;
            }
        }
        return total;
    }
}
