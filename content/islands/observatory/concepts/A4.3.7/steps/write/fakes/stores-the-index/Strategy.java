public class Strategy {
    public int fitness(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length; i++) {
            //<edit>
            if (genes[i] == target[i]) {
                same = i;
            }
            //</edit>
        }
        return same;
    }
}
