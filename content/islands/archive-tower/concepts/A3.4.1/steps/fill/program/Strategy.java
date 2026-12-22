public class Strategy {
    // countNear counts the stalls within maxDist tiles of the farm.
    // Math.abs drops a minus sign, so Math.abs(-3) is 3. Here it gives the gap between a stall and the farm.
    // A spatial database answers this kind of question about places.
    public int countNear(int[] stallX, int farmX, int maxDist) {
        int nearCount = 0;
        for (int i = 0; i < stallX.length; i++) {
            if (Math.abs(stallX[i] - ________) <= ________) {
                ________++;
            }
        }
        return nearCount;
    }
}
