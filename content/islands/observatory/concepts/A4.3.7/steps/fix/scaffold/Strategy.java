public class Strategy {
    public int fitness(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length; i++) {
            if (genes[i] == target[i]) {
                same++;
            }
        }
        return same;
    }

    // Selection: return the index of the fittest seed. A tie goes to the lowest index.
    public int fittest(int[][] population, int[] target) {
        int best = 0;
        for (int i = 1; i < population.length; i++) {
            if (fitness(population[i], target) >= fitness(population[best], target)) {
                best = i;
            }
        }
        return best;
    }
}
