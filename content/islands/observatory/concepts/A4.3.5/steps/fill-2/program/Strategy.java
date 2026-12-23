public class Strategy {
    public int milkOnly(int[] milk, int[] eggs) {
        int count = 0;
        for (int i = 0; i < milk.length; i++) {
            if (milk[i] == 1 ________ eggs[i] ________ 0) {
                count++;
            }
        }
        return count;
    }
}
