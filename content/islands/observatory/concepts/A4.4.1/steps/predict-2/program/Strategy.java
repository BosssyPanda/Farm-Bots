public class Strategy {
    public int gapPercent(int[] area, int[] late) {
        int[] sent = new int[2];
        int[] slow = new int[2];
        for (int i = 0; i < area.length; i++) {
            sent[area[i]]++;
            slow[area[i]] = slow[area[i]] + late[i];
        }
        return Math.abs(100 * slow[0] / sent[0] - 100 * slow[1] / sent[1]);
    }
}
