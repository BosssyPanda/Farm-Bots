public class Strategy {
    public int cheapest(int work, int maxRounds) {
        int[] units = {2, 8, 32};
        int[] price = {5, 20, 90};
        for (int i = 0; i < units.length; i++) {
            int rounds = (work + units[i] - 1) / units[i];
            if (rounds <= maxRounds) {
                return price[i];
            }
        }
        return -1;
    }
}
