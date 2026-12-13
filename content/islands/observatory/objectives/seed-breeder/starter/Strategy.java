public class Strategy {
    // Return how many positions hold the same value in genes and target.
    // fitness({1, 0, 1, 1}, {1, 1, 1, 0}) is 2. This starter always returns 0.
    public int fitness(int[] genes, int[] target) {
        return 0;
    }

    // Return a new array: mum's genes before index cut, then dad's genes from index cut on.
    // crossover({1, 1, 1, 1}, {0, 0, 0, 0}, 1) is {1, 0, 0, 0}. This starter returns an empty array.
    public int[] crossover(int[] mum, int[] dad, int cut) {
        return new int[0];
    }

    // Return a copy of genes with the gene at position flipped (0 becomes 1, 1 becomes 0).
    // mutate({1, 0, 1}, 1) is {1, 1, 1}. This starter returns an empty array.
    public int[] mutate(int[] genes, int position) {
        return new int[0];
    }

    // Return the index of the seed (row) with the highest fitness; a tie goes to the lowest index.
    // This starter always returns 0.
    public int fittest(int[][] population, int[] target) {
        return 0;
    }
}
