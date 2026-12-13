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

    public int[] crossover(int[] mum, int[] dad, int cut) {
        int[] child = new int[mum.length];
        for (int i = 0; i < child.length; i++) {
            if (i < cut) {
                child[i] = mum[i];
            } else {
                child[i] = dad[i];
            }
        }
        return child;
    }

    public int[] mutate(int[] genes, int position) {
        int[] copy = new int[genes.length];
        for (int i = 0; i < genes.length; i++) {
            copy[i] = genes[i];
        }
        copy[position] = 1 - copy[position];
        return copy;
    }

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
