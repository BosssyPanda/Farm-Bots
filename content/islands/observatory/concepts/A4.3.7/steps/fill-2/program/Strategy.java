public class Strategy {
    public int[] mutate(int[] genes, int[] roll, int rate) {
        int[] copy = new int[genes.length];
        for (int i = 0; i < genes.length; i++) {
            if (roll[i] ________ rate) {
                copy[i] = 1 ________ genes[i];
            } else {
                copy[i] = genes[i];
            }
        }
        return copy;
    }
}
