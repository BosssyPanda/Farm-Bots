public class Strategy {
    // Return how many positions hold the same value in genes and target.
    // fitness({1, 0, 1, 1}, {1, 1, 1, 0}) is 2.
    public int fitness(int[] genes, int[] target) {
        int same = 0;
        for (int i = 0; i < genes.length; i++) {
            if (genes[i] == target[i]) {
                same = same + 1;
            }
        }
        return same;
    }

    // Return a new array: mum's genes before index cut, then dad's genes from index cut on.
    // crossover({1, 1, 1, 1}, {0, 0, 0, 0}, 1) is {1, 0, 0, 0}.
    public int[] crossover(int[] mum, int[] dad, int cut) {
        int[] child = new int[mum.length];
        for (int i = 0; i < cut; i++) {
            child[i] = mum[i];
        }
        for (int i = cut; i < dad.length; i++) {
            child[i] = dad[i];
        }
        return child;
    }

    // Return a copy of genes with the gene at position flipped (0 becomes 1, 1 becomes 0).
    // mutate({1, 0, 1}, 1) is {1, 1, 1}.
    public int[] mutate(int[] genes, int position) {
        int[] copy = new int[genes.length];
        for (int i = 0; i < genes.length; i++) {
            copy[i] = genes[i];
        }
        if (copy[position] == 0) {
            copy[position] = 1;
        } else {
            copy[position] = 0;
        }
        return copy;
    }

    // Return the index of the seed (row) with the highest fitness; a tie goes to the lowest index.
    public int fittest(int[][] population, int[] target) {
        int best = 0;
        int bestScore = fitness(population[0], target);
        for (int i = 1; i < population.length; i++) {
            int score = fitness(population[i], target);
            if (score > bestScore) {
                bestScore = score;
                best = i;
            }
        }
        return best;
    }
}
