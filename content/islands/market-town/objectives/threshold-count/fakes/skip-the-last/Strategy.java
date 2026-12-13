public class Strategy {
    public int needCharge(int[] levels) {
        int count = 0;
        for (int i = 0; i < levels.length - 1; i++) {
            if (levels[i] < 50) {
                count++;
            }
        }
        return count;
    }

    public int chargedTotal(int[] levels) {
        int total = 0;
        for (int i = 0; i < levels.length - 1; i++) {
            if (levels[i] >= 50) {
                total += levels[i];
            }
        }
        return total;
    }

    public boolean allCharged(int[] levels) {
        for (int i = 0; i < levels.length - 1; i++) {
            if (levels[i] < 50) {
                return false;
            }
        }
        return true;
    }
}
