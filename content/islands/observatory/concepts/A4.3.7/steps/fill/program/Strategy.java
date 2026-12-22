public class Strategy {
    public int[] crossover(int[] mum, int[] dad, int cut) {
        int[] child = new int[mum.________];
        for (int i = 0; i < child.length; i++) {
            if (i ________ cut) {
                child[i] = mum[i];
            } else {
                child[i] = ________[i];
            }
        }
        return child;
    }
}
