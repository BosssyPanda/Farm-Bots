public class Strategy {
    public int fitness(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length; i++) {
            //<edit>
            if (target[i] == genes[i]) {
                same = same + 1;
            }
            //</edit>
        }
        return same;
    }
}
