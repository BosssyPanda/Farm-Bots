public class Strategy {
    public int discounted(int[] reward) {
        int total = 0;
        int weight = 64;
        for (int i = 0; i < reward.length; i++) {
            total = total + reward[i] ________ weight;
            weight = weight ________ 2;
        }
        return total;
    }
}
