public class Strategy {
    public int needCharge(int[] levels) {
        int needCharge = 0;
        for (int i = 0; i < levels.length; i++) {
            if (levels[i] < 50) {
                needCharge++;
            }
        }
        return needCharge;
    }

    public int chargedTotal(int[] levels) {
        int chargedTotal = 0;
        for (int i = 0; i < levels.length; i++) {
            if (levels[i] >= 50) {
                chargedTotal += levels[i];
            }
        }
        return chargedTotal;
    }

    public boolean allCharged(int[] levels) {
        return needCharge(levels) == 0;
    }
}
