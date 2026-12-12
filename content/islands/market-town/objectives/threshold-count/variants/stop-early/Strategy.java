public class Strategy {
    public int needCharge(int[] levels) {
        int count = 0;
        for (int level : levels) {
            if (level < 50) {
                count = count + 1;
            }
        }
        return count;
    }

    public int chargedTotal(int[] levels) {
        int total = 0;
        for (int level : levels) {
            if (level >= 50) {
                total = total + level;
            }
        }
        return total;
    }

    public boolean allCharged(int[] levels) {
        for (int i = 0; i < levels.length; i++) {
            if (levels[i] < 50) {
                return false;
            }
        }
        return true;
    }
}
